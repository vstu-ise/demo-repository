import argparse
import html
from html.parser import HTMLParser
from hashlib import sha256
import json
import re
import shutil
from urllib.parse import urlsplit
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "src"
LANGUAGES = ("ru", "en")
TOKEN = re.compile(r"\[\[([a-z0-9_.\-/ ]+)\]\]")
WIDGET = re.compile(r'\bdata-widget="([^"]+)"')


def read(path):
    return path.read_text(encoding="utf-8")


def load(path):
    return json.loads(read(path))


def write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8", newline="\n")


def output_url(folder, lang):
    if folder == "index":
        return "index.html" if lang == "ru" else "en/index.html"
    prefix = "pages/" if lang == "ru" else "pages/en/"
    return prefix + folder + ".html"


def render(markup, values, fragments, urls, template):
    def replace(match):
        directive = match[1]
        name, _, argument = directive.partition(" ")
        if name == "url":
            return html.escape(values["root"] + urls[argument])
        if name == "include":
            return expand(read(fragments / argument)).rstrip()
        if name == "local":
            path = fragments / f"{template}-{argument}.html"
            return expand(read(path)).rstrip() if path.exists() else ""
        return values[directive]

    def expand(text):
        return TOKEN.sub(replace, text)

    return expand(markup)


def translations(lang):
    groups = load(SOURCE / "locales" / f"{lang}.json")
    result = {}
    for group, items in groups.items():
        for key, value in items.items():
            if not value.strip():
                raise ValueError(f"Пустой перевод {lang}: {group}.{key}")
            result[f"{group}.{key}"] = html.escape(value)
    return result


def scripts(widgets, lang):
    names = ["config", f"routes-{lang}", "navigation", "accessibility", "api", "typography", "search", "cookies"]
    if widgets:
        names.append("content")
        if "carousel" in widgets:
            names.append("carousel")
        if "news" in widgets:
            names.append("calendar")
        if widgets & {"news", "news-detail", "carousel", "student-news"}:
            names.append("news")
        if widgets & {"projects", "featured-projects", "project-detail"}:
            names.append("projects")
        if widgets & {"catalog", "programme-sections"}:
            names.append("tabs")
        if "feedback" in widgets:
            names.append("feedback")
        if widgets & {"teachers", "teacher-detail"}:
            names.append("teachers")
        if widgets & {"admission", "student-news", "resources"}:
            names.append("students")
        if any(name.endswith("-detail") for name in widgets):
            names.append("gallery")
        names.append("app")
    paths = ["js/" + name + ".js" for name in names]
    if widgets:
        paths.insert(7, "vendor/vue.global.prod.js")
    return paths


class SearchContent(HTMLParser):
    """Индексируем только содержательные блоки страницы до добавления общего макета."""
    def __init__(self):
        super().__init__()
        self.headings = []
        self.paragraphs = []
        self.skip = []
        self.block = None
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in {"br", "img", "hr", "input", "source", "wbr"}:
            return
        attrs = dict(attrs)
        if (self.skip or tag in {"nav", "form", "button", "template", "script", "style", "svg"}
                or "data-widget" in attrs or "hidden" in attrs or attrs.get("role") in {"status", "alert"}
                or (tag == "a" and {"button", "knopka"}.intersection(attrs.get("class", "").split()))):
            self.skip.append(tag)
        elif tag in {"h1", "h2", "h3", "h4", "h5", "h6", "summary", "p", "li"}:
            self.block = tag
            self.parts = []

    def handle_data(self, data):
        if self.block and not self.skip:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if self.skip:
            if self.skip[-1] == tag:
                self.skip.pop()
        elif tag == self.block:
            text = " ".join("".join(self.parts).split())
            target = self.paragraphs if tag in {"p", "li"} else self.headings
            if text and text not in target:
                target.append(text)
            self.block = None


def build(output):
    data = SOURCE / "data"
    parts = SOURCE / "components"
    pages = load(data / "pages.json")
    menu = load(data / "navigation.json")
    contacts = load(data / "contacts.json")
    admissions = load(data / "admissions.json")
    admissions["total_places"] = admissions["applied_places"] + admissions["business_places"]
    shell = read(SOURCE / "layouts/base.html")
    texts = {lang: translations(lang) for lang in LANGUAGES}
    if texts["ru"].keys() != texts["en"].keys():
        raise ValueError(texts["ru"].keys() ^ texts["en"].keys())
    urls = {lang: {p["id"]: output_url(name, lang) for name, p in pages.items()} for lang in LANGUAGES}
    if len(urls["ru"]) != len(pages):
        raise ValueError("Повторный id страницы")
    details = {p["detail"]: p["id"] for p in pages.values() if "detail" in p}
    # Сохраняем порядок каскада и отдаём браузеру один файл стилей.
    styles = ["variables", "style", "animations", "responsive", "accessibility"]
    css = read(SOURCE / "assets/fonts/montserrat.css").replace("url(./", "url(../fonts/")
    for name in styles:
        css += "\n" + read(SOURCE / "css" / f"{name}.css")
    demo = {file.stem: load(file) for file in sorted((data / "demo").glob("*.json"))}
    demo["resources"] = []
    index = {}
    css_version = sha256(css.encode("utf-8")).hexdigest()[:12]
    script_versions = {
        "js/" + path.name: "?v=" + sha256(path.read_bytes()).hexdigest()[:12]
        for path in (SOURCE / "js").glob("*.js")
    }
    documents = {}
    for lang, other in (("ru", "en"), ("en", "ru")):
        index[lang] = []
        for name, page in pages.items():
            key = page["id"]
            template = page.get("template", name)
            url = urls[lang][key]
            root = "../" * url.count("/") or "./"
            values = {}
            for group, fields in (("contact", contacts), ("admissions", admissions)):
                for field, value in fields.items():
                    values[f"{group}.{field}"] = html.escape(str(value))
            for token, text in texts[lang].items():
                values[token] = TOKEN.sub(lambda match: values[match[1]], text)

            links = []
            for item in menu:
                active = ' aria-current="page"' if item == page.get("section") else ""
                links.append(f'<a href="{root}{urls[lang][item]}" data-route="{item}"{active}>{values["nav."+item]}</a>')
            values["alphabet"] = "cyrillic" if lang == "ru" else "latin"
            values.update(page=key, lang=lang, root=root, title=values[name+".title"],
                          description=values[name+".description"], alternate_url=root+urls[other][key],
                          alternate_lang=other, main_links="\n".join(links),
                          footer_links="\n".join(links), detail_type=page.get("detail", ""))
            def fill(markup):
                return render(markup, values, parts, urls[lang], template)

            content = fill(read(SOURCE / "pages" / f"{template}.html"))
            widgets = set(WIDGET.findall(content))
            templates = fill(read(parts / "content-card.html")) if widgets else ""
            if page.get("detail"):
                templates += fill(read(parts / "gallery.html"))
            if "carousel" in widgets:
                templates += fill(read(parts / "carousel-component.html"))
            values.update(content=content, widget_templates=templates,
                          noscript=f'<noscript>{values["text.noscript"]}</noscript>' if widgets else "",
                          styles=f'<link rel="stylesheet" href="{root}assets/css/site.css?v={css_version}">',
                          scripts="\n".join(f'<script defer fetchpriority="low" src="{root}assets/{path}{script_versions.get(path, "")}"></script>' for path in scripts(widgets, lang)))
            documents[url] = fill(shell)
            if TOKEN.search(documents[url]):
                raise ValueError(f"Остался шаблон в {url}")
            if not page.get("detail") and key not in {"404", "search", "program-detail", "program-years", "program-career"}:
                parsed = SearchContent()
                parsed.feed(content)
                title = html.unescape(values["title"].split(" · ")[0])
                headings = [h for h in parsed.headings if h != " ".join(title.split())]
                index[lang].append(dict(id=key, title=title, headings=headings, paragraphs=parsed.paragraphs))

    assets = output / "assets"
    shutil.copytree(SOURCE / "assets", assets, dirs_exist_ok=True)
    write(assets / "css/site.css", css)
    shutil.copytree(SOURCE / "js", assets / "js", dirs_exist_ok=True)
    for lang in LANGUAGES:
        labels = load(SOURCE / "locales" / f"{lang}.json")["dynamic"]
        payload = dict(programCodes=[admissions["applied_code"], admissions["business_code"]], labels=labels, routes=dict(pages=urls, details=details), department=contacts, demo=demo)
        write(assets / f"js/routes-{lang}.js", "Object.assign(ISE, " + json.dumps(payload, ensure_ascii=False) + ");")
        write(assets / f"js/index-{lang}.js", "ISE.index = " + json.dumps(index[lang], ensure_ascii=False) + ";")
    for url, document in documents.items():
        write(output / url, document)
    for url, document in documents.items():
        for path in re.findall(r'(?<![:\w-])(?:href|src)="([^"]+)"', document):
            link = urlsplit(path)
            if link.scheme or link.netloc or not link.path:
                continue
            if not (output / url).parent.joinpath(link.path).is_file():
                raise ValueError(f"{url} → {path}")
    write(output / ".nojekyll", "")
    print(f"Собрано страниц: {len(documents)}. Папка: {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Собрать статический сайт кафедры ИСЭ.")
    parser.add_argument("--output", type=Path, default=ROOT / "dist", help="Каталог для собранного сайта")
    args = parser.parse_args()
    output_dir = args.output.resolve()
    if output_dir == ROOT or output_dir in ROOT.parents or output_dir == SOURCE or SOURCE in output_dir.parents:
        parser.error("Выберите отдельный каталог для собранного сайта.")
    build(output_dir)

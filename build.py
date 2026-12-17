import argparse
import html
import json
import re
import shutil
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


def render(markup, values, fragments, urls, page_dir):
    def replace(match):
        directive = match[1]
        name, _, argument = directive.partition(" ")
        if name == "url":
            return html.escape(values["root"] + urls[argument])
        if name == "include":
            return expand(read(fragments / argument)).rstrip()
        if name == "local":
            for filename in (f"{argument}.{values['lang']}.html", f"{argument}.html"):
                path = page_dir / filename
                if path.is_file():
                    return expand(read(path)).rstrip()
            return ""
        return values[directive]

    def expand(text):
        return TOKEN.sub(replace, text)

    return expand(markup)


def menu_links(menu, urls, lang, root, active=None, primary=False):
    links = []
    for key, translations in menu.items():
        state = ' aria-current="page"' if key == active else ""
        route = f' data-route="{key}"' if primary else ""
        href = html.escape(root + urls[key])
        label = html.escape(translations[lang])
        links.append(f'        <a href="{href}"{route}{state}>{label}</a>')
    return "\n".join(links)


def tags(root, paths, pattern):
    return "\n".join(pattern.format(root + path) for path in paths)


def build(output):
    layout = SOURCE / "marina/layout"
    shared = SOURCE / "shared/templates"
    shell = read(layout / "base.html")
    menu = load(layout / "navigation.json")
    text_labels = load(shared / "labels.json") | load(SOURCE / "vika/templates/labels.json")
    layout_labels = load(layout / "labels.json")
    contacts = load(layout / "contacts.json")
    admissions = load(SOURCE / "ivan/data/admissions.json")
    admissions["total_places"] = admissions["applied_places"] + admissions["business_places"]
    pages = {}
    detail_routes = {}
    for manifest in sorted(SOURCE.glob("*/pages/*/page.json")):
        page = load(manifest)
        page_id = page["id"]
        if page_id in pages:
            raise ValueError(f"Повторный идентификатор страницы {page_id}: {manifest}")
        pages[page_id] = (page, manifest.parent)
        if "detail" in page:
            if page["detail"] in detail_routes:
                raise ValueError(f"Повторный тип записи {page['detail']}: {manifest}")
            detail_routes[page["detail"]] = page_id
    urls = {
        lang: {key: output_url(folder.name, lang) for key, (_, folder) in pages.items()}
        for lang in LANGUAGES
    }
    for lang in LANGUAGES:
        if len(set(urls[lang].values())) != len(pages):
            raise ValueError(f"Повторяющийся адрес страницы для языка {lang}")

    base_scripts = [
        "assets/denis/js/config.js", "assets/shared/routes.js",
        "assets/denis/js/navigation.js", "assets/vika/js/accessibility.js",
    ]
    feature_scripts = [
        "assets/" + script.relative_to(SOURCE).as_posix()
        for owner in ("denis", "ivan", "vika")
        for script in sorted((SOURCE / owner / "js").glob("*.js"))
        if "assets/" + script.relative_to(SOURCE).as_posix() not in base_scripts + ["assets/denis/js/api.js"]
    ]
    interactive_scripts = [
        "assets/shared/vendor/vue.global.prod.js", "assets/shared/demo.js",
        "assets/denis/js/api.js", "assets/shared/js/content.js",
        *feature_scripts, "assets/shared/js/app.js",
    ]
    styles = [
        "assets/marina/fonts/montserrat.css", "assets/marina/css/style.css",
        "assets/denis/css/feature.css", "assets/vika/css/feature.css",
        "assets/marina/css/responsive.css", "assets/denis/css/responsive.css",
        "assets/vika/css/accessibility.css", "assets/denis/css/accessibility.css",
    ]
    styles += [
        "assets/" + path.relative_to(SOURCE).as_posix()
        for path in sorted(SOURCE.glob("*/css/pages.css"))
    ]
    render_pages = {}
    for page_id, (page, folder) in pages.items():
        for lang, other in (("ru", "en"), ("en", "ru")):
            url = urls[lang][page_id]
            root = "../" * url.count("/") or "./"
            values = {
                "page": html.escape(page_id), "lang": lang, "root": root,
                "title": html.escape(page[lang]["title"]),
                "description": html.escape(page[lang]["description"]),
                "alternate_url": html.escape(root + urls[other][page_id]),
                "alternate_lang": other,
                "language_choice": (
                    "<strong>RU</strong><span> / </span><span>EN</span>" if lang == "ru"
                    else "<span>RU</span><span> / </span><strong>EN</strong>"
                ),
                "main_links": menu_links(menu, urls[lang], lang, root, page.get("section"), primary=True),
                "footer_links": menu_links(menu, urls[lang], lang, root),
                "detail_type": html.escape(page.get("detail", "")),
            }
            for prefix, data in (("contact", contacts), ("admissions", admissions)):
                values.update({f"{prefix}.{key}": html.escape(str(value)) for key, value in data.items()})
            for prefix, labels in (("layout", layout_labels), ("text", text_labels)):
                values.update({f"{prefix}.{key}": html.escape(value[lang]) for key, value in labels.items()})
            try:
                content = render(read(folder / f"{lang}.html"), values, SOURCE, urls[lang], folder).rstrip()
                widgets = WIDGET.findall(content)
                widget_templates = []
                if widgets:
                    widget_templates.append(read(shared / "content-card.html").rstrip())
                if "carousel" in widgets:
                    widget_templates.append(read(SOURCE / "denis/templates/carousel-component.html").rstrip())
                values.update(
                    content=content,
                    widget_templates="\n".join(widget_templates),
                    noscript=f'<noscript>{values["text.noscript"]}</noscript>' if widgets else "",
                    styles=tags(root, styles, '  <link rel="stylesheet" href="{}">'),
                    scripts=tags(root, base_scripts + (interactive_scripts if widgets else []),
                                 '  <script defer src="{}"></script>'),
                )
                document = render(shell, values, SOURCE, urls[lang], folder)
            except (KeyError, FileNotFoundError) as error:
                raise ValueError(f"{folder}/{lang}.html: {error}") from error
            if TOKEN.search(document):
                raise ValueError(f"Не раскрыт шаблон на странице {url}: {TOKEN.search(document)[0]}")
            render_pages[url] = document

    datasets = {
        "news": load(SOURCE / "denis/data/news.json"),
        "projects": load(SOURCE / "ivan/data/projects.json"),
        "teachers": [],
        "resources": [],
    }
    routes = {"pages": urls, "details": detail_routes}
    for owner in sorted(SOURCE.iterdir()):
        for directory in ("js", "css", "vendor", "fonts", "images"):
            assets = owner / directory
            if not assets.is_dir():
                continue
            target = output / "assets"
            if directory != "images":
                target /= owner.name
            shutil.copytree(assets, target / directory, dirs_exist_ok=True)
    for url, document in render_pages.items():
        write(output / url, document)
    write(output / "assets/shared/routes.js", f"ISE.routes = {json.dumps(routes, ensure_ascii=False)};\n" + f"ISE.department = {json.dumps(contacts, ensure_ascii=False)};\n")
    write(output / "assets/shared/demo.js", f"ISE.demo = {json.dumps(datasets, ensure_ascii=False, indent=2)};\n")
    write(output / ".nojekyll", "")
    print(f"Собрано страниц: {len(render_pages)}. Папка: {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Собрать статический сайт кафедры ИСЭ.")
    parser.add_argument("--output", type=Path, default=ROOT / "dist", help="Каталог для собранного сайта")
    args = parser.parse_args()
    output_dir = args.output.resolve()
    if output_dir == ROOT or output_dir in ROOT.parents or output_dir == SOURCE or SOURCE in output_dir.parents:
        parser.error("Выберите отдельный каталог для собранного сайта.")
    build(output_dir)

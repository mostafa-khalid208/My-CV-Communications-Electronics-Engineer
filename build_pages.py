import json
import re
import html
from pathlib import Path

SITE_NAME = "Eng. Mostafa Khalid Sallam | MKS.Tech"
SITE_URL = "https://mostafa-khalid208.github.io/My-CV-Communications-Electronics-Engineer"
FALLBACK_ARTICLE_IMAGE = "https://i.postimg.cc/bJjPN3Y3/IMG_20251124_054956_985.png"
FALLBACK_TEACHING_IMAGE = "https://i.postimg.cc/8z5PqKsM/Picsart_26_01_14_23_40_58_850.png"
DEFAULT_AVATAR = "https://i.postimg.cc/KvHWwG8W/914248218-3129380860726986-6372143162471228216-n.jpg"
DEFAULT_COVER = "https://i.postimg.cc/FsB68rHx/916666828-3129381680726904-7446979560321909281-n.jpg"

TOP_ROUTES = [
    ("", "Eng. Mostafa Khalid Sallam | MKS.Tech", "Portfolio, Engineering Articles & Teaching Hub of Eng. Mostafa Khalid Sallam — Communications & Electronics Engineer, Flutter & ML Developer, Udemy Instructor."),
    ("about", "About Me | MKS.Tech", "Biography, engineering vision, telecommunications, electronics, IoT, AI, and software skills of Eng. Mostafa Khalid Sallam."),
    ("specializations", "Core Specializations | MKS.Tech", "Telecommunications, Electronics, Software, Networks, and Artificial Intelligence specializations."),
    ("experience", "Work Experiences | MKS.Tech", "Work history: Former CM Engineer at AFRO Group (Huawei e&EG, Jun–Dec 2026), Udemy Instructor, and Teaching Assistant at SVA."),
    ("education", "Education & Profile | MKS.Tech", "Bachelor's Degree in Communication and Electronics Engineering (GPA 3.58/4.0 Excellent) at SVA."),
    ("projects", "Technical Projects | MKS.Tech", "Explore MKS Muslim App & Web PWA, MKS Portfolio App, MZ Services, and Smart Agriculture Graduation Project."),
    ("skills", "Technical Skills | MKS.Tech", "Programming, Flutter, ESP32/Arduino, Firebase, TEMS Investigation, Atoll, CCNA, and Engineering Tools."),
    ("training", "Training & Experiences | MKS.Tech", "Professional trainings from Udemy, NTI/Huawei ETA, Creativa, Telecom Egypt WE, Trust Telecom Academy, and Robotech."),
    ("courses", "Courses & Trainings Details | MKS.Tech", "Detailed curriculum and verified certificates of completed engineering programs."),
    ("certificates", "Certificates & Honors | MKS.Tech", "Academic 1st Place & 3rd Place Honors, HCIA-AI, CCNA, RF Planning, Microwave Transmission, and Flutter certificates."),
    ("contact", "Contact & Apps Hub | MKS.Tech", "Connect via LinkedIn, GitHub, Facebook, WhatsApp, Udemy, freelance portals, and direct MKS APK downloads."),
    ("articles", "Engineering Knowledge Hub | MKS.Tech", "406+ bilingual engineering and technology articles on telecom, 5G/6G, AI, cybersecurity, space, and science."),
    ("teachings", "Teaching, Courses & Coupons | MKS.Tech", "Udemy courses, YouTube playlists, seminars, and exclusive free/discount coupons."),
    ("studio", "Owner Studio | MKS.Tech", "MKS.Tech Owner CMS Studio.")
]


def clean_text(text):
    if not text:
        return ""
    clean = re.sub(r"<[^>]+>", " ", str(text))
    return re.sub(r"\s+", " ", clean).strip()


def boot_head_script(depth, icon_url=""):
    fav_expr = f'"{icon_url}"' if icon_url else "base + 'assets/icons/favicon-64.png'"
    apple_expr = f'"{icon_url}"' if icon_url else "base + 'assets/icons/apple-touch-icon.png'"
    return f"""<script>
    (function () {{
      var parts = (window.location.pathname || '/').split('/').filter(Boolean);
      if (parts.length && /\\.[a-z0-9]+$/i.test(parts[parts.length - 1])) parts.pop();
      var rootParts = parts.length >= {depth} ? parts.slice(0, parts.length - {depth}) : [];
      var base = rootParts.length ? '/' + rootParts.join('/') + '/' : '/';
      window.__MKS_BASE__ = base;
      var l1 = document.createElement('link'); l1.rel = 'stylesheet'; l1.href = base + 'src/styles/main.css'; document.head.appendChild(l1);
      var l2 = document.createElement('link'); l2.rel = 'manifest'; l2.href = base + 'manifest.webmanifest'; document.head.appendChild(l2);
      var l3 = document.createElement('link'); l3.rel = 'icon'; l3.type = 'image/png'; l3.href = {fav_expr}; document.head.appendChild(l3);
      var l4 = document.createElement('link'); l4.rel = 'apple-touch-icon'; l4.href = {apple_expr}; document.head.appendChild(l4);
    }})();
  </script>"""


def boot_body_script():
    return """<script>
    (function(){var s=document.createElement('script');s.type='module';s.src=(window.__MKS_BASE__||'/')+'src/app.js';document.body.appendChild(s);})();
  </script>"""


def render_shell_html(*, depth, title, description, image, canonical, og_type="website", lang="en", dir_attr="ltr", keywords="", json_ld=None, noindex=False, icon_url="", site_name=SITE_NAME):
    ld_block = f'<script type="application/ld+json">{json.dumps(json_ld, ensure_ascii=False)}</script>' if json_ld else ""
    kw_block = f'<meta name="keywords" content="{html.escape(keywords)}" />' if keywords else ""
    robots_block = '<meta name="robots" content="noindex, nofollow" />' if noindex else ""

    return f"""<!DOCTYPE html>
<html lang="{lang}" dir="{dir_attr}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <meta name="mks-depth" content="{depth}" />
  {robots_block}
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(description)}" />
  {kw_block}
  <meta name="author" content="Eng. Mostafa Khalid Sallam" />
  <meta name="theme-color" content="#05070d" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <link rel="canonical" href="{html.escape(canonical)}" />

  <meta property="og:type" content="{og_type}" />
  <meta property="og:url" content="{html.escape(canonical)}" />
  <meta property="og:title" content="{html.escape(title)}" />
  <meta property="og:description" content="{html.escape(description)}" />
  <meta property="og:image" content="{html.escape(image)}" />
  <meta property="og:image:secure_url" content="{html.escape(image)}" />
  <meta property="og:site_name" content="{html.escape(site_name)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{html.escape(title)}" />
  <meta name="twitter:description" content="{html.escape(description)}" />
  <meta name="twitter:image" content="{html.escape(image)}" />
  {ld_block}

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Cinzel:wght@600;700;800&family=Cinzel+Decorative:wght@700;900&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" />
  {boot_head_script(depth, icon_url)}
</head>
<body>
  <div id="mks-navbar"></div>
  <main id="mks-app" class="app-main"></main>
  <div id="mks-footer"></div>
  {boot_body_script()}
</body>
</html>
"""


def load_articles():
    art_dir = Path("data/articles")
    articles = []
    if art_dir.exists():
        for p in art_dir.glob("*.json"):
            with open(p, "r", encoding="utf-8") as f:
                articles.append(json.load(f))
    articles.sort(key=lambda a: (a.get("date") or "", int(a.get("id") or 0)), reverse=True)
    return articles


def load_teachings():
    with open("data/teachings.json", "r", encoding="utf-8") as f:
        return json.load(f)


def load_meta():
    pf_path = Path("data/portfolio.json")
    if pf_path.exists():
        with open(pf_path, "r", encoding="utf-8") as f:
            return json.load(f).get("meta", {})
    return {}


def main():
    meta = load_meta()
    site_title = meta.get("siteTitle") or SITE_NAME
    icon_url = meta.get("siteIconUrl") or ""
    articles = load_articles()
    teachings = load_teachings()

    summary_list = [
        {
            "id": art.get("id"),
            "category": art.get("category", "other"),
            "image": art.get("image", "#"),
            "link": art.get("link", "#"),
            "date": art.get("date", ""),
            "tags": art.get("tags", []),
            "title": art.get("title", {"ar": "", "en": ""}),
            "summary": art.get("summary", {"ar": "", "en": ""}),
        }
        for art in articles
    ]
    Path("data").mkdir(parents=True, exist_ok=True)
    with open("data/articles-summary.json", "w", encoding="utf-8") as f:
        json.dump(summary_list, f, ensure_ascii=False, indent=2)

    for route, title, desc in TOP_ROUTES:
        depth = 0 if not route else 1
        out_path = Path("index.html") if not route else Path(route) / "index.html"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        canonical = SITE_URL if not route else f"{SITE_URL}/{route}"
        img = FALLBACK_ARTICLE_IMAGE if route == "articles" else (FALLBACK_TEACHING_IMAGE if route == "teachings" else DEFAULT_AVATAR)
        page_title = site_title if not route else title
        out_path.write_text(
            render_shell_html(depth=depth, title=page_title, description=desc, image=img, canonical=canonical, noindex=(route == "studio"), icon_url=icon_url, site_name=site_title),
            encoding="utf-8",
        )

    sitemap_urls = [f"{SITE_URL}/" if not r else f"{SITE_URL}/{r}" for r, _, _ in TOP_ROUTES if r != "studio"]

    for art in articles:
        aid = art.get("id")
        title_ar = art.get("title", {}).get("ar", "")
        title_en = art.get("title", {}).get("en", "")
        sum_ar = clean_text(art.get("summary", {}).get("ar", ""))
        sum_en = clean_text(art.get("summary", {}).get("en", ""))
        main_title = title_ar or title_en or f"Article {aid}"
        main_sum = sum_ar or sum_en
        img = art.get("image", "")
        if not img or img == "#" or not str(img).startswith("http"):
            img = FALLBACK_ARTICLE_IMAGE
        tags = art.get("tags", [])
        canonical = f"{SITE_URL}/articles/{aid}"
        sitemap_urls.append(canonical)

        art_folder = Path("articles") / str(aid)
        art_folder.mkdir(parents=True, exist_ok=True)
        (art_folder / "index.html").write_text(
            render_shell_html(
                depth=2,
                title=f"{main_title} | {meta.get('brandPrefix', 'MKS')}{meta.get('brandSuffix', '.Tech')}",
                description=main_sum,
                image=img,
                canonical=canonical,
                og_type="article",
                lang="ar" if title_ar else "en",
                dir_attr="rtl" if title_ar else "ltr",
                keywords=", ".join(tags),
                icon_url=icon_url,
                site_name=site_title,
                json_ld={
                    "@context": "https://schema.org",
                    "@type": "Article",
                    "headline": main_title,
                    "image": [img],
                    "datePublished": art.get("date", ""),
                    "author": {"@type": "Person", "name": "Eng. Mostafa Khalid Sallam"},
                    "description": main_sum,
                },
            ),
            encoding="utf-8",
        )

    for item in teachings:
        tid = item.get("id")
        itype = item.get("type", "course")
        title_ar = item.get("title", {}).get("ar", "")
        title_en = item.get("title", {}).get("en", "")
        sum_ar = clean_text(item.get("summary", {}).get("ar", ""))
        sum_en = clean_text(item.get("summary", {}).get("en", ""))
        coupon_code = item.get("couponCode", "")
        main_title = title_ar or title_en or f"Teaching {tid}"
        main_sum = sum_ar or sum_en
        if itype == "coupon" and coupon_code:
            main_title = f"🎟️ كود خصم: {coupon_code} - {main_title}"
            main_sum = f"كود الكوبون: {coupon_code} | {main_sum}"

        img = item.get("image", "")
        if not img or img == "#" or not str(img).startswith("http"):
            img = FALLBACK_TEACHING_IMAGE
        canonical = f"{SITE_URL}/teachings/{tid}"
        sitemap_urls.append(canonical)

        t_folder = Path("teachings") / str(tid)
        t_folder.mkdir(parents=True, exist_ok=True)
        (t_folder / "index.html").write_text(
            render_shell_html(
                depth=2,
                title=f"{main_title} | {meta.get('brandPrefix', 'MKS')}{meta.get('brandSuffix', '.Tech')}",
                description=main_sum,
                image=img,
                canonical=canonical,
                lang="ar" if title_ar else "en",
                dir_attr="rtl" if title_ar else "ltr",
                icon_url=icon_url,
                site_name=site_title,
            ),
            encoding="utf-8",
        )

    url_entries = "\n".join(f"  <url><loc>{html.escape(u)}</loc></url>" for u in sitemap_urls)
    Path("sitemap.xml").write_text(
        f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{url_entries}
</urlset>
""",
        encoding="utf-8",
    )

    print(f"Built {len(TOP_ROUTES)} routes, {len(articles)} article pages, {len(teachings)} teaching pages, and sitemap.xml!")


if __name__ == "__main__":
    main()

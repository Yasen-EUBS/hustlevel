"""Rebuilds public/hypertrophy-guide.pdf from supabase/functions/guide-chat/guide.md (A4, brand header, page numbers).

Usage: python3 scripts/build-guide-pdf.py supabase/functions/guide-chat/guide.md public/hypertrophy-guide.pdf
Needs: pip install markdown playwright (with Chromium) and the Inter font."""
import re, sys, markdown, asyncio
from playwright.async_api import async_playwright
SRC, OUT = sys.argv[1], sys.argv[2]
md = open(SRC, encoding='utf-8').read()
# Title line and the two intro paragraphs go into the dark header card.
m = re.match(r'# [^\n]*\n+(.*?)\n\n(.*?)\n\n', md, re.S)
intro1, intro2, body = m.group(1), m.group(2), md[m.end():]
html_body = markdown.markdown(body, extensions=['tables'])
MARK = '<svg viewBox="0 0 64 64" width="52" height="52" style="flex-shrink:0"><polyline points="13,32 32,17 51,32" fill="none" stroke="#5F7D22" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/><polyline points="13,47 32,32 51,47" fill="none" stroke="#C6FF3D" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
HTML = f"""<!doctype html><html><head><meta charset="utf-8"><style>
@page {{ size: A4; margin: 16mm 17mm 18mm; }}
body {{ font-family: Inter, sans-serif; color: #111418; font-size: 10.2pt; line-height: 1.62; margin: 0; }}
.hero {{ background: #0B0F14; color: #E6EAF0; border-radius: 12px; padding: 22px 28px 22px 26px; display: flex; gap: 26px; align-items: center; margin-bottom: 22px; }}
.hero h1 {{ margin: 0 0 8px; font-size: 22pt; line-height: 1.15; font-weight: 800; letter-spacing: -0.02em; border: 0; padding: 0; color: #fff; }}
.hero h1 b {{ color: #C6FF3D; font-weight: 800; }}
.hero p {{ margin: 0 0 4px; color: #C9CED6; font-size: 9.6pt; line-height: 1.6; }}
h1 {{ font-size: 15.5pt; font-weight: 700; margin: 26px 0 10px; padding-top: 10px; border-top: 3px solid #C6FF3D; break-after: avoid; }}
h2 {{ font-size: 11.5pt; font-weight: 700; color: #5F7D22; margin: 18px 0 6px; break-after: avoid; }}
p {{ margin: 0 0 8px; }} ul, ol {{ margin: 0 0 10px; padding-left: 22px; }} li {{ margin: 2px 0; }}
strong {{ font-weight: 700; }}
table {{ width: 100%; border-collapse: collapse; margin: 6px 0 12px; font-size: 9.2pt; break-inside: auto; }}
th {{ background: #F1F3F5; text-align: left; font-weight: 700; padding: 7px 10px; }}
td {{ padding: 7px 10px; border-bottom: 1px solid #E6E8EB; vertical-align: top; }}
tr {{ break-inside: avoid; }}
</style></head><body>
<div class="hero">{MARK}<div><h1>Hust<b>Level</b> Training Guide</h1><p>{intro1}</p><p>{intro2}</p></div></div>
{html_body}
</body></html>"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); pg = await b.new_page()
        await pg.set_content(HTML, wait_until='load')
        await pg.pdf(path=OUT, format='A4', print_background=True, display_header_footer=True,
                     header_template='<span></span>',
                     footer_template='<div style="width:100%;font-family:Inter,sans-serif;font-size:7pt;color:#9aa0a6;text-align:right;padding-right:17mm"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
                     margin={'top': '16mm', 'bottom': '18mm', 'left': '17mm', 'right': '17mm'})
        await b.close()
asyncio.run(main())

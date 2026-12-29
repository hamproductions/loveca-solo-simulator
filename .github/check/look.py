import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base, out, strict = sys.argv[1], Path(sys.argv[2]), sys.argv[3] == 'new'
out.mkdir(parents=True, exist_ok=True)
found = {}

def open_page(browser, script=''):
    context = browser.new_context(viewport={'width': 390, 'height': 760}, device_scale_factor=2, has_touch=True, locale='en-US')
    context.route('**/*', lambda route: route.continue_() if route.request.method == 'GET' and route.request.url.startswith(base) else route.abort())
    context.add_init_script(script)
    page = context.new_page()
    page.set_default_timeout(15000)
    page.goto(base)
    page.wait_for_timeout(1500)
    return page

turn = lambda page: page.locator('p', has_text='Turn').first.inner_text()
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', args=['--mute-audio'])
    page = open_page(browser)
    page.get_by_role('button', name='start', exact=True).click()
    page.wait_for_timeout(800)
    page.get_by_role('button', name='5', exact=True).dblclick(delay=20)
    page.wait_for_timeout(300)
    found['after a double tap on 5'] = turn(page)
    page.screenshot(path=out / 'double.png')
    page.get_by_role('button', name='Undo').click()
    page.wait_for_timeout(300)
    found['after "Undo"'] = turn(page)
    page.reload()
    page.wait_for_timeout(1500)
    found['after a reload'] = turn(page)
    page = open_page(browser, "Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };")
    text = page.locator('body').inner_text()
    found['full storage, page opened'] = 'Oopsie' not in text
    if found['full storage, page opened']:
        page.get_by_role('button', name='start', exact=True).click()
        page.wait_for_timeout(300)
        found['full storage, game runs'] = turn(page)
        found['full storage, said so'] = 'could not store the game' in page.locator('body').inner_text()
    page.screenshot(path=out / 'full.png')
    browser.close()
for key, value in found.items(): print(key, ':', value)
if strict and (found['after a double tap on 5'], found['after "Undo"'], found['after a reload'], found.get('full storage, said so')) != ('Turn 2', 'Turn 1', 'Turn 1', True): sys.exit(1)

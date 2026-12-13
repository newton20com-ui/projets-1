from playwright.sync_api import sync_playwright
import os, secrets, base64
host='http://127.0.0.1:3000'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME') or None,args=['--no-sandbox'])
 errors=[]
 def page():
  a=b.new_page(viewport={'width':390,'height':815})
  a.set_default_timeout(4500)
  a.on('pageerror',lambda e:errors.append(str(e)))
  a.on('console',lambda m:print(m.text[:160]) if m.type=='error' else None)
  return a
 def check(a):
  a.wait_for_load_state()
  for w in [360,390,768,1440]:
   a.set_viewport_size({'width':w,'height':815})
   assert a.evaluate('document.documentElement.scrollWidth')<=w,(a.url.split('#')[0],w)
  print(a.url.split('#')[0], '360 390 768 1440 OK')
 def fill(a,k,v):a.locator('form [name='+k+']').fill(v)
 a=page()
 a.goto(host);check(a)
 a.keyboard.press('Tab');assert a.evaluate('document.activeElement.className')=='logo'
 a.route('**/img/10.webp',lambda r:r.abort());a.reload();a.wait_for_selector('img[src="/img/9.webp"]')
 assert a.locator('img').first.evaluate('i=>i.naturalWidth>0')
 fill(a,'q','electriques');a.locator('form button').click()
 a.wait_for_url('**/decouvrir?*');check(a);assert a.locator('.card').count()==1
 fill(a,'q','zzzzzz');a.locator('form button').click();a.wait_for_selector('text=Aucun événement')
 a.goto(host+'/connexion');check(a)
 a.click('#switch');fill(a,'name','Equipe Test');fill(a,'email',secrets.token_hex(10)+'@example.org');fill(a,'password',secrets.token_hex(20))
 a.click('form button');a.wait_for_url('**/espace');check(a)
 a.goto(host+'/nouveau');check(a)
 for k,v in dict(title='Création publique',description='Test navigateur',city='Ouaga',address='Jardin',agenda='Concert',starts='2032-01-05T14:00',ends='2032-01-05T16:00').items():fill(a,k,v)
 a.locator('[name=image]').set_input_files('public/img/3.webp')
 a.click('#add');a.locator('.kind').last.locator('input').first.fill('VIP')
 a.click('form button:not([type])');a.wait_for_url('**/gestion/*');check(a)
 a.click('[data-state=live]');a.wait_for_selector('a[href^="/evenement/"]')
 url=host+a.locator('a[href^="/evenement/"]').get_attribute('href')
 v=page();v.goto(url);check(v)
 fill(v,'name','Marie Test');fill(v,'email','marie@example.org');v.check('[name=consent]')
 v.route('**/action/reserve',lambda r:r.abort())
 v.click('form button');v.wait_for_selector('#alert:not(:empty)');assert '/evenement/' in v.url
 v.unroute('**/action/reserve')
 v.route('**/action/reserve',lambda r:r.fulfill(body='<invalid>'))
 v.click('form button');v.wait_for_selector('#alert:not(:empty)');assert '/evenement/' in v.url
 v.unroute('**/action/reserve')
 v.locator('form button').evaluate('b=>{b.click();b.click()}')
 v.wait_for_url('**/billet#*');v.wait_for_selector('#ticket img');check(v)
 v.reload();v.wait_for_selector('#ticket img')
 qr=base64.b64decode(v.locator('#ticket img').get_attribute('src').split(',')[1])
 ref=v.locator('#ticket h3').last.text_content()
 a.reload();assert a.locator('details').count()==1
 fillfilter=a.locator('#find');fillfilter.fill('inconnu');assert a.locator('#none').is_visible()
 fillfilter.fill('Marie');assert a.locator('details').is_visible()
 a.click('a[href^="/controle/"]');a.wait_for_selector('#camera');check(a)
 a.click('#camera');a.wait_for_selector('text=Caméra indisponible')
 a.fill('#manual input',ref);a.click('#manual button');a.wait_for_selector('#admit')
 for text in ['Entrée enregistrée','Déjà utilisé']:
  a.locator('#qrfile').set_input_files({'name':'qr.png','mimeType':'image/png','buffer':qr})
  a.wait_for_timeout(900);print(a.locator('#result').inner_text());a.wait_for_selector('text='+text)
 v.reload();v.wait_for_selector('text=Déjà utilisé')
 assert not errors,errors
 print('PASS')

"""SELAH | Pruebas de estructura y funcionamiento. No contacta servicios externos."""
# =============================================
# 01. IMPORTACIONES Y RUTA DEL PROYECTO
# =============================================
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import base64
import json
import re
import shutil
import subprocess
import sys
from bs4 import BeautifulSoup
import tinycss2
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[1]
PAGINAS = ['index.html', 'producto.html', 'nosotros.html', 'contacto.html']
ARCHIVOS = {p: BeautifulSoup((RAIZ / p).read_text(encoding='utf-8'), 'html.parser') for p in PAGINAS}
CATALOGO = [json.loads(x) for x in re.findall(r'Object\.freeze\((\{[^\n]+\})\)', (RAIZ/'js/catalogo.js').read_text(encoding='utf-8'))]
REFERENCIAS = {p['id']: p for p in CATALOGO}

# 02. PRUEBAS ESTÁTICAS: comparan rutas, etiquetas y fuentes de datos.
assert sorted(p.name for p in RAIZ.glob('*.html')) == sorted(PAGINAS)
assert len(CATALOGO) == len(REFERENCIAS) == 8
cantidad_enlaces = cantidad_imagenes = 0
for archivo, sopa in ARCHIVOS.items():
    ids = [x['id'] for x in sopa.select('[id]')]
    assert len(ids) == len(set(ids)), archivo
    assert len(sopa.select('main')) == len(sopa.select('h1')) == 1
    assert [x['href'] for x in sopa.select('link[rel=stylesheet]')] == ['css/kit.css', 'css/estilos.css', f'css/{Path(archivo).stem}.css']
    for nav in sopa.select('header nav, footer nav'):
        assert [a['href'] for a in nav.select('a')] == PAGINAS
        assert [a['href'] for a in nav.select('[aria-current=page]')] == [archivo]
    for elemento in sopa.select('[aria-describedby], [aria-labelledby], label[for]'):
        for atributo in ['aria-describedby','aria-labelledby','for']:
            assert all(i in ids for i in elemento.get(atributo,'').split()), (archivo, elemento)
    for img in sopa.select('img'):
        assert img.get('alt','').strip(), (archivo, img)
        assert (RAIZ / img['src']).is_file(), img
        cantidad_imagenes += 1
    for el in sopa.select('[href], script[src]'):
        valor = el.get('href', el.get('src'))
        url = urlsplit(valor)
        if url.scheme or url.netloc: continue
        destino = url.path or archivo
        assert (RAIZ / destino).is_file(), (archivo, valor)
        if url.fragment: assert ARCHIVOS[destino].find(id=url.fragment), (archivo, valor)
        if el.name == 'a': cantidad_enlaces += 1
        if 'producto' in parse_qs(url.query): assert parse_qs(url.query)['producto'][0] in REFERENCIAS
    if archivo in ['index.html','producto.html']:
        tarjetas = sopa.select('.producto[data-producto]')
        assert len(tarjetas) == (3 if archivo == "index.html" else 8)
        assert len({t["data-producto"] for t in tarjetas}) == len(tarjetas)
        if archivo == "index.html":
            assert sopa.select_one(".seleccion-mosaico") and not sopa.select_one(".filtros")
            assert {t["data-producto"] for t in tarjetas} == {"beige", "negro-grande", "lila"}
        else:
            assert sopa.select_one(".catalogo-portada") and sopa.select_one("#orden")
            assert {t["data-producto"] for t in tarjetas} == set(REFERENCIAS)
        for t in tarjetas:
            item = REFERENCIAS[t['data-producto']]
            assert int(t['data-precio']) == item['precio']
            assert int(re.sub(r'\D','', t.select_one('.precio').text)) == item['precio']
            assert t.h3.text == item['nombre'] and t.img['src'] == item['imagen']
            assert parse_qs(urlsplit(t.a['href']).query)['producto'] == [item['id']]
print(f'OK: 4 páginas, 8 referencias, {cantidad_enlaces} enlaces locales y {cantidad_imagenes} imágenes con alt y archivo existente.')
for css in (RAIZ/'css').glob('*.css'):
    reglas = tinycss2.parse_stylesheet(css.read_text(encoding='utf-8'), skip_whitespace=True, skip_comments=True)
    assert not any(r.type == 'error' for r in reglas), css
if shutil.which('node'):
    for js in (RAIZ/'js').glob('*.js'):
        subprocess.run(['node','--check',str(js)], check=True)
    print(f'OK: sintaxis de los {len(list((RAIZ/"js").glob("*.js")))} scripts JavaScript (Node).')
print('OK: estructura sintáctica de las 6 hojas CSS.')

# 03. CARGA AISLADA EN NAVEGADOR
# Se insertan los archivos en memoria porque algunos entornos bloquean localhost y file://.
# Para las pruebas de diseño se conservan las imágenes originales del paquete mediante data URI.
# Los parámetros se inyectan como cadena de prueba; el enlace real se revisa estáticamente arriba.
def cargar(pagina, archivo, parametros='', canales=False, sin_js=False):
    html = (RAIZ/archivo).read_text(encoding='utf-8')
    sopa = BeautifulSoup(html, 'html.parser')
    estilos = [(RAIZ/el['href']).read_text(encoding='utf-8') for el in sopa.select('link[rel=stylesheet]')]
    scripts = [(RAIZ/el['src']).read_text(encoding='utf-8') for el in sopa.select('script[src]')]
    for el in sopa.select('link,script'): el.decompose()
    for el in sopa.select('img'):
        el['src'] = 'data:image/jpeg;base64,' + base64.b64encode((RAIZ/el['src']).read_bytes()).decode()
    pagina.set_content(str(sopa), wait_until='domcontentloaded')
    for css in estilos: pagina.add_style_tag(content=css)
    if not sin_js:
        for js in scripts:
            js = js.replace('new URLSearchParams(window.location.search)', f'new URLSearchParams({json.dumps(parametros)})')
            if canales:
                # Datos de prueba solamente en memoria. No abrir enlaces reales.
                js = js.replace("whatsapp: '',", "whatsapp: '573000000000',").replace("correo: '',", "correo: 'test@example.invalid',")
            pagina.add_script_tag(content=js)

# 04. CASOS DE USO: tamaños de pantalla, filtros, pedido y consulta.
with sync_playwright() as p:
    ruta = shutil.which('chromium') or shutil.which('google-chrome')
    navegador = p.chromium.launch(**({'executable_path':ruta} if ruta else {}), args=['--no-sandbox'])
    for archivo in PAGINAS:
        pagina = navegador.new_page(viewport={'width':360,'height':800})
        pagina.set_default_timeout(4000)
        errores = []
        pagina.on('pageerror', lambda e: errores.append(str(e)))
        cargar(pagina, archivo)
        for ancho in [360,390,768,1024,1280,1920,2560]:
            pagina.set_viewport_size({'width':ancho,'height':800})
            dimensiones = pagina.evaluate('({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth})')
            assert dimensiones['w'] == dimensiones['s'], (archivo, ancho, dimensiones)
            # 04A. MÁRGENES EXTERIORES Y RELLENO INTERIOR DE PANELES
            # Medimos los rectángulos reales; 1 cm CSS = 96/2,54 px.
            medidas = pagina.evaluate("""() => ({
                contenedores: [...document.querySelectorAll('.contenedor')].map(e => ({
                    izq:e.getBoundingClientRect().left,
                    der:document.documentElement.clientWidth-e.getBoundingClientRect().right
                })),
                relleno: parseFloat(getComputedStyle(document.querySelector('.portada-texto')).paddingLeft)
            })""")
            margen = 2*96/2.54 if ancho > 1000 else (max(24,min(ancho*.04,2*96/2.54)) if ancho > 700 else max(12,min(ancho*.04,24)))
            relleno = 96/2.54 if ancho > 1000 else (max(20,min(ancho*.03,96/2.54)) if ancho > 700 else max(14,min(ancho*.04,24)))
            assert all(abs(m['izq']-margen)<.1 and abs(m['der']-margen)<.1 for m in medidas['contenedores']), (archivo,ancho,medidas)
            assert abs(medidas['relleno']-relleno)<.1, (archivo,ancho,medidas)

        assert not errores, errores
        print(f'OK: {archivo}, 360/390/768/1024/1280/1920/2560 px: sin desbordamiento; márgenes y relleno verificados; sin errores JS.')
        pagina.close()

    pagina = navegador.new_page(viewport={'width':360,'height':800})
    cargar(pagina,'producto.html')
    pagina.locator('#buscar').fill('cafe')
    assert pagina.locator('.producto:visible').count() == 1
    pagina.locator('#rango').select_option('70000')
    assert pagina.locator('.producto:visible').count() == 0 and pagina.locator('#sin-resultados').is_visible()
    pagina.locator('#limpiar').click()
    assert pagina.locator('.producto:visible').count() == 8
    # 04B. ORDENACIÓN: el listado conserva las ocho referencias y puede restaurarse.
    for modo, inverso in [('asc', False), ('desc', True)]:
        pagina.locator('#orden').select_option(modo)
        precios = pagina.locator('.producto').evaluate_all('(nodos) => nodos.map(n => Number(n.dataset.precio))')
        assert precios == sorted(precios, reverse=inverso)
    pagina.locator('#buscar').fill('negro')
    assert pagina.locator('.producto:visible').count() == 3
    pagina.locator('#limpiar').click()
    assert pagina.locator('#orden').input_value() == 'original'
    assert pagina.locator('.producto').evaluate_all('(nodos) => nodos.map(n => n.dataset.producto)') == list(REFERENCIAS)
    pagina.close()
    print('OK: búsqueda sin tildes, filtro combinado, cero resultados, orden ascendente/descendente y reinicio.')

    for item in CATALOGO:
        pagina = navegador.new_page(viewport={'width':360,'height':800})
        cargar(pagina,'contacto.html',f'?modo=pedido&producto={item["id"]}')
        assert pagina.locator('#ct-producto').input_value() == item['id']
        assert pagina.locator('#ct-foto').get_attribute('src') == item['imagen']
        for cantidad in ['1','20']:
            pagina.locator('#ct-cantidad').fill(cantidad)
            total = int(re.sub(r'\D','',pagina.locator('#ct-subtotal').inner_text()))
            assert total == item['precio'] * int(cantidad)
        pagina.close()
    print('OK: 8 preselecciones simuladas, 8 fichas y 16 cálculos (1 y 20 unidades).')

    for canales in [False]:
        pagina = navegador.new_page(viewport={'width':360,'height':800})
        errores = []
        pagina.on('pageerror', lambda e: errores.append(str(e)))
        cargar(pagina,'contacto.html','?modo=pedido&producto=inexistente',canales=canales)
        assert pagina.locator('#ct-producto').input_value() == ''
        pagina.locator('#ct-preparar').click()
        assert pagina.locator('#ct-nombre').get_attribute('aria-invalid') == 'true'
        pagina.locator('#ct-nombre').fill('Nombre de prueba')
        pagina.locator('#ct-producto').select_option('ladrillo')
        pagina.locator('#ct-municipio').fill('Medellín')
        pagina.locator('#ct-direccion').fill('Dirección de prueba')
        for cantidad in ['0','21','1.5','-1','']:
            pagina.locator('#ct-cantidad').fill(cantidad)
            assert pagina.locator('#ct-cantidad').get_attribute('aria-invalid') == 'true'
            assert pagina.locator('#ct-subtotal').inner_text() == 'Por calcular'
            pagina.locator('#ct-preparar').click()
            assert pagina.locator('#ct-resultado').is_hidden()
        pagina.locator('#ct-cantidad').fill('3')
        pagina.locator('#ct-telefono').fill('abc')
        pagina.locator('#ct-preparar').click()
        assert pagina.locator('#ct-resultado').is_hidden()
        pagina.locator('#ct-telefono').fill('')
        pagina.locator('#ct-preparar').click()
        assert pagina.locator('#ct-resultado').is_visible()
        ticket = pagina.locator('#ct-vista').inner_text()
        assert '255.000' in ticket and 'Dirección de prueba' in ticket
        assert pagina.locator('#ct-whatsapp').is_visible() == canales
        assert pagina.locator('#ct-email-mensaje').is_visible() == canales
        if canales:
            url = pagina.locator('#ct-whatsapp').get_attribute('href')
            assert parse_qs(urlsplit(url).query)['text'] == [ticket]
        assert pagina.locator('#ct-whatsapp-inactivo').is_visible() and pagina.locator('#ct-whatsapp-inactivo').is_disabled()
        assert pagina.locator('#ct-whatsapp').get_attribute('href') is None
        assert not pagina.locator('#ct-copiar').is_visible()
        pagina.locator('#ct-alternativas summary').click()
        pagina.locator('#ct-copiar').click()
        pagina.wait_for_function("document.getElementById('ct-estado-copia').textContent.length > 0", timeout=4000)
        copia = pagina.locator('#ct-estado-copia').inner_text()
        assert 'copiado' in copia or 'Copia manualmente' in copia
        assert pagina.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        pagina.locator('#ct-editar').click()
        assert pagina.locator('#ct-resultado').is_hidden() and pagina.locator('#ct-whatsapp').get_attribute('href') is None
        pagina.locator('input[value=consulta]').check()
        assert pagina.locator('#ct-producto').is_disabled()
        pagina.locator('#ct-motivo').select_option('Pedidos y entregas')
        assert pagina.locator('#ct-referencia').is_visible()
        pagina.locator('#ct-referencia').fill('REF-PRUEBA')
        pagina.locator('#ct-mensaje').fill('Consulta de prueba <img src=x onerror=alert(1)>')
        pagina.locator('#ct-preparar').click()
        ticket = pagina.locator('#ct-vista').inner_text()
        assert 'REF-PRUEBA' in ticket and '<img' in ticket and 'Dirección de prueba' not in ticket
        assert pagina.locator('#ct-vista img').count() == 0
        pagina.locator('#ct-mensaje').fill('Otro mensaje válido')
        assert pagina.locator('#ct-resultado').is_hidden()
        assert not errores, errores
        pagina.close()
        print(f'OK: consulta/pedido, validación, edición, vista previa, texto literal, canales simulados={canales}; portapapeles: {copia}')
    # 05. CANALES SIMULADOS: se comprueban las URL sin navegar a servicios externos.
    pagina = navegador.new_page(viewport={'width':360,'height':800})
    cargar(pagina,'contacto.html','?modo=pedido&producto=beige',canales=True)
    resultado = pagina.evaluate("""()=>{
        const $ = id => document.getElementById(id);
        const set = (id,v) => {
            $(id).value=v;
            $(id).dispatchEvent(new Event($(id).tagName==='SELECT'?'change':'input',{bubbles:true}));
        };
        const submit = () => $('formulario-contacto').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
        set('ct-nombre','Nombre de prueba');
        set('ct-municipio','Medellín');
        set('ct-direccion','Dirección de prueba');
        set('ct-cantidad','3');
        submit();
        const ticket = $('ct-vista').textContent;
        const a = $('ct-whatsapp');
        const mail = $('ct-email-mensaje');
        if ($('ct-resultado').hidden || a.hidden || mail.hidden || new URL(a.href).searchParams.get('text') !== ticket || !ticket.includes('210.000')) throw Error('Canales');
        set('ct-cantidad','4');
        if (!$('ct-resultado').hidden || a.hasAttribute('href')) throw Error('Edición');
        document.querySelector('input[value=consulta]').click();
        set('ct-motivo','Productos y disponibilidad');
        set('ct-mensaje','Cotizar bolso café & negro #1 + envío? 😊');
        submit();
        const mensaje=$('ct-vista').textContent;
        if ($('ct-resultado').hidden || new URL(a.href).searchParams.get('text') !== mensaje || !mensaje.includes('😊') || mensaje.includes('Dirección de prueba')) throw Error('Consulta y Unicode');
        if (new URL(a.href).origin !== 'https://wa.me' || new URL(a.href).pathname !== '/573000000000') throw Error('Destinatario');
        if ($('ct-alternativas').open || !$('ct-whatsapp-inactivo').hidden) throw Error('Jerarquía de acciones');
        // Interceptar el clic para comprobar su estado sin abrir servicios externos.
        let bloqueado = null;
        document.addEventListener('click', e => { if(e.target.closest('#ct-whatsapp')) { bloqueado=e.defaultPrevented; e.preventDefault(); } });
        a.click();
        if (bloqueado || !$('ct-estado-whatsapp').textContent.includes('No se ha verificado')) throw Error('Clic válido');
        $('ct-mensaje').value='Texto cambiado sin evento input';
        a.click();
        if (!bloqueado || !$('ct-resultado').hidden || a.hasAttribute('href')) throw Error('Autocompletado');
        submit();
        for (const numero of ['', '+573000000000','0573000000000','123','https://example.com','573000000000?text=x','5730000000000000']) {
            if (WHATSAPP_SELAH.numeroValido(numero) || WHATSAPP_SELAH.crearEnlace(numero,'Mensaje válido') !== null) throw Error('Número inválido');
        }
        if (WHATSAPP_SELAH.crearEnlace('573000000000','   ') !== null) throw Error('Mensaje vacío');
        return 'OK: WhatsApp simulado, destino fijo, Unicode, consulta y pedido, clic interceptado, correo alternativo, números inválidos y revocación por edición/autocompletado.';
    }""")
    print(resultado)
    # 05A. VISTA PREVIA ABIERTA: verificar tarjeta y botones en varios anchos.
    for ancho in [360,390,768,1280,1920]:
        pagina.set_viewport_size({'width':ancho,'height':800})
        assert pagina.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth'), ancho
        assert pagina.locator('#ct-whatsapp').bounding_box()['height'] >= 52
        assert pagina.locator('#ct-editar').is_visible()
    print('OK: tarjeta de WhatsApp abierta a 360/390/768/1280/1920 px; botón táctil >=52px; sin desbordamiento.')
    pagina.close()
    pagina = navegador.new_page()
    cargar(pagina,'contacto.html',sin_js=True)
    assert pagina.locator('#formulario-contacto').is_hidden() and pagina.locator('#ct-inicializacion').is_visible()
    pagina.close()
    navegador.close()
    print('OK: formulario protegido si la lógica JavaScript no inicia.')
print('RESULTADO: todas las pruebas ejecutadas superadas. Navegación HTTP real, fotos originales y canales comerciales reales pendientes.')

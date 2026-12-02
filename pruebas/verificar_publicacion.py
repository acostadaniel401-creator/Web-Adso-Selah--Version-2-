"""SELAH | Control de salida. No crea commits ni envía mensajes comerciales."""
# =============================================
# 01. CONFIGURACIÓN Y ARCHIVOS DE REFERENCIA
# =============================================
import argparse
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit
from urllib.request import urlopen
from urllib.error import URLError
from bs4 import BeautifulSoup

RAIZ = Path(__file__).resolve().parents[1]
PAGINAS = ('index.html', 'producto.html', 'nosotros.html', 'contacto.html')
MARCADORES = json.loads((RAIZ / 'pruebas/marcadores.json').read_text(encoding='utf-8'))
ARGUMENTOS = argparse.ArgumentParser(description='Verifica preparación local y, opcionalmente, una publicación real de SELAH.')
ARGUMENTOS.add_argument('--url', help='URL HTTPS real de GitHub Pages, copiada de Settings > Pages; no inventarla.')
args = ARGUMENTOS.parse_args()
pendientes = []

# 02. RECURSOS REALES: SHA-256 compara los bytes con los marcadores del ZIP.
# Una huella distinta solo demuestra que el archivo cambió; revisar su contenido visual.
def comprobar_imagen(ruta, datos):
    if not datos:
        pendientes.append(f'Imagen ausente: {ruta}')
    elif hashlib.sha256(datos).hexdigest() == MARCADORES.get(ruta):
        pendientes.append(f'Imagen provisional: {ruta}')

for ruta in MARCADORES:
    archivo = RAIZ / ruta
    comprobar_imagen(ruta, archivo.read_bytes() if archivo.is_file() else b'')

# 03. CANALES COMERCIALES: el formato no certifica titularidad.
# Se pide WhatsApp porque es el canal central del módulo original.
def comprobar_canales(codigo, origen):
    whatsapp = re.search(r"\bwhatsapp:\s*['\"]([0-9]*)['\"]", codigo)
    correo = re.search(r"\bcorreo:\s*['\"]([^'\"]*)['\"]", codigo)
    if not whatsapp or not re.fullmatch(r'[1-9]\d{7,14}', whatsapp.group(1)):
        pendientes.append(f'{origen}: WhatsApp sin formato comercial válido confirmado.')
    if not correo or not re.fullmatch(r'[^\s@?&#]+@[^\s@?&#]+\.[A-Za-z]{2,}', correo.group(1)):
        print(f'AVISO: {origen}: correo opcional sin configurar.')
    print('IMPORTANTE: confirmar titularidad del canal con el emprendedor y probarlo manualmente.')

comprobar_canales((RAIZ/'js/config-contacto.js').read_text(encoding='utf-8'), 'Local')

# 04. VERIFICACIÓN HTTP DE LA VERSIÓN PUBLICADA (SOLO SI SE DA UNA URL).
# urlopen obtiene recursos públicos; no inicia sesión, modifica ni envía formularios.
if args.url:
    base = args.url.rstrip('/') + '/'
    partes = urlsplit(base)
    if partes.scheme != 'https' or not partes.netloc or partes.query or partes.fragment:
        ARGUMENTOS.error('Introduce la URL HTTPS base del sitio, sin parámetros ni fragmentos.')
    cache = {}
    def obtener(url):
        if url not in cache:
            with urlopen(url, timeout=12) as respuesta:
                cache[url] = respuesta.read()
        return cache[url]
    def comprobar_destino(url):
        p = urlsplit(url)
        if p.netloc != partes.netloc or p.scheme != partes.scheme:
            return  # No contactar servicios de terceros como WhatsApp.
        sin_fragmento = url.split('#', 1)[0]
        datos = obtener(sin_fragmento)
        if p.fragment and not BeautifulSoup(datos, 'html.parser').find(id=p.fragment):
            pendientes.append(f'Fragmento inexistente: {url}')
    try:
        obtener(base)
        for nombre in PAGINAS:
            url = urljoin(base, nombre)
            sopa = BeautifulSoup(obtener(url), 'html.parser')
            for nav in sopa.select('header nav, footer nav'):
                if [a.get('href') for a in nav.select('a')] != list(PAGINAS):
                    pendientes.append(f'Menú diferente: {nombre}')
            if len(sopa.select('header nav, footer nav')) != 2:
                pendientes.append(f'Falta navegación: {nombre}')
            if [a.get('href') for a in sopa.select('link[rel=stylesheet]')] != ['css/kit.css','css/estilos.css',f'css/{Path(nombre).stem}.css']:
                pendientes.append(f'Hojas CSS inesperadas: {nombre}')
            for elemento in sopa.select('a[href], link[href], script[src], img[src]'):
                if elemento.name == 'img' and not elemento.get('alt','').strip():
                    pendientes.append(f'Imagen sin alt: {nombre}')
                enlace = elemento.get('href', elemento.get('src'))
                try:
                    comprobar_destino(urljoin(url, enlace))
                except (URLError, TimeoutError) as e:
                    pendientes.append(f'Enlace HTTP no comprobado: {nombre} -> {enlace}: {e}')
            print(f'REVISADO HTTP: {nombre}')
        for ruta in MARCADORES:
            comprobar_imagen(ruta, obtener(urljoin(base, ruta)))
        comprobar_canales(obtener(urljoin(base, 'js/config-contacto.js')).decode('utf-8'), 'Publicado')
    except (URLError, TimeoutError) as e:
        pendientes.append(f'No se pudo completar la verificación HTTP: {e}')
else:
    pendientes.append('Versión publicada no comprobada: ejecutar con --url y la URL real.')

# 05. RESULTADO: salir con código 1 si hay bloqueos objetivos.
# Aun con código 0, falta revisar 360 px, fotos, Git y feedback reales.
for pendiente in pendientes:
    print('PENDIENTE:', pendiente)
print('Revisar manualmente la vista a 360 px, los commits de cada cuenta y los comentarios del cliente.')
raise SystemExit(1 if pendientes else 0)

/* =============================================
   SELAH - INTEGRACIÓN WHATSAPP | CONTACTO
   01. CLICK TO CHAT: creación del enlace oficial y control del botón.
   No realiza solicitudes de red ni envía mensajes automáticamente.
   ============================================= */
'use strict';

const WHATSAPP_SELAH = (() => {
    /* VALIDACIÓN DEL NÚMERO COMERCIAL
       El patrón permite entre 8 y 15 dígitos, sin signo + ni espacios.
       Este control comprueba formato, no titularidad ni cuenta activa. */
    function numeroValido(numero) {
        return typeof numero === 'string' && /^[1-9]\d{7,14}$/.test(numero);
    }

    /* ENLACE DEL MENSAJE PREPARADO
       La codificación URL conserva saltos de línea, tildes y símbolos
       para que el contenido siga siendo texto y no altere la URL.
       El dominio y el destinatario son fijos; solo el texto varía.
       Se devuelve null si no hay un destinatario o mensaje válido. */
    function crearEnlace(numero, texto) {
        if (!numeroValido(numero) || typeof texto !== 'string' || !texto.trim()) return null;
        const url = new URL(`https://wa.me/${numero}`);
        // encodeURIComponent usa %20 para espacios y conserva el formato del ticket.
        // toWellFormed evita errores si el texto contiene un carácter Unicode incompleto.
        const mensaje = typeof texto.toWellFormed === 'function' ? texto.toWellFormed() : texto;
        try {
            url.search = `?text=${encodeURIComponent(mensaje)}`;
        } catch (error) {
            // URLSearchParams también codifica Unicode inválido en navegadores antiguos.
            url.searchParams.set('text', texto);
        }
        return url.href;
    }

    /* CONTROL DEL BOTÓN Y DEL ESTADO DE WHATSAPP
       Las referencias vienen de contacto.html. Este módulo no lee
       el formulario ni conoce sus precios: contacto.js valida el ticket.
       Se usa un enlace nativo para que el navegador pueda abrir el chat
       en respuesta al clic, sin ventanas emergentes iniciadas por scripts. */
    function crearCanal({ numero, enlace, inactivo, destino, estado, alternativa }) {
        const disponible = numeroValido(numero);
        let urlPreparada = null;

        /* LIMPIEZA: impide enviar una versión anterior del mensaje. */
        function limpiar() {
            urlPreparada = null;
            enlace.hidden = true;
            enlace.removeAttribute('href');
            inactivo.hidden = true;
            destino.textContent = '';
            estado.textContent = '';
            alternativa.open = false;
        }

        /* PREPARACIÓN: solo se llama después de validar y mostrar el ticket. */
        function preparar(texto) {
            limpiar();
            urlPreparada = crearEnlace(numero, texto);
            if (urlPreparada) {
                enlace.href = urlPreparada;
                enlace.hidden = false;
                destino.textContent = `Destinatario: SELAH · +${numero}`;
                estado.textContent = 'Mensaje preparado · Aún no enviado';
                return true;
            }
            // No crear un enlace vacío ni enviar al número del cliente.
            inactivo.hidden = false;
            destino.textContent = 'El número comercial de SELAH aún no está configurado.';
            estado.textContent = 'Mensaje preparado · Canal no disponible';
            return false;
        }

        /* APERTURA: no se afirma que WhatsApp se haya abierto ni enviado.
           contacto.js revisa que los datos no hayan cambiado antes del clic. */
        function indicarApertura() {
            if (urlPreparada) estado.textContent = 'Continúa en WhatsApp y confirma el envío. No se ha verificado la entrega.';
        }

        return Object.freeze({ disponible, preparar, limpiar, indicarApertura });
    }

    return Object.freeze({ numeroValido, crearEnlace, crearCanal });
})();

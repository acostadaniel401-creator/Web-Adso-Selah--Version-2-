/* =============================================
   SELAH - CONFIGURACIÓN COMERCIAL | CONTACTO
   01. DATOS PÚBLICOS DE LOS CANALES DE ATENCIÓN
   Este archivo se carga antes de whatsapp.js y contacto.js.
   ============================================= */
'use strict';

/* NÚMERO DE WHATSAPP BUSINESS
   Es el número que RECIBIRÁ las consultas y pedidos de la tienda.
   Escribe el indicativo internacional seguido del número, solo dígitos.
   Para Colombia: 57 seguido de los 10 dígitos del celular comercial.
   No uses el teléfono escrito por el cliente como destinatario.
   Vacío significa que el canal todavía no está disponible.
   Confirma con el emprendedor que el número es suyo y está activo.
   No pongas contraseñas, claves API ni datos privados en este archivo:
   todo el código de un sitio estático puede ser leído por visitantes. */
const CONFIG_CONTACTO = Object.freeze({
    whatsapp: '',

    /* CORREO ELECTRÓNICO: alternativa opcional de atención. */
    correo: '',

    /* HORARIO: texto confirmado por el emprendimiento. */
    horario: '',

    /* POLÍTICA DE DATOS: ruta relativa de una página existente. */
    politicaDatos: ''
});

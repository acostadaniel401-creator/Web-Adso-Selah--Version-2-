/* =============================================
   SELAH - PRODUCTOS | BÚSQUEDA Y FILTROS
   Este archivo actúa únicamente sobre producto.html.
   ============================================= */
'use strict';
(() => {
    /* 01. REFERENCIAS AL DOM
       getElementById localiza un elemento por su identificador.
       Array.from transforma la colección de tarjetas en un arreglo. */
    const filtros = document.getElementById('filtros');
    if (!filtros) return;
    const buscar = document.getElementById('buscar');
    const rango = document.getElementById('rango');
    const orden = document.getElementById('orden');
    const lista = document.getElementById('lista-productos');
    const tarjetas = Array.from(document.querySelectorAll('.producto[data-producto]'));
    const estado = document.getElementById('estado-catalogo');
    const aviso = document.getElementById('sin-resultados');

    /* 02. NORMALIZACIÓN DEL TEXTO
       normalize separa las tildes para que "cafe" encuentre "café". */
    function normalizar(texto) {
        return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    }

    /* 03. APLICACIÓN DE FILTROS
       Cada tarjeta se muestra solo si cumple ambas condiciones.
       dataset lee los atributos data-* del HTML. */
    function actualizar() {
        const consulta = normalizar(buscar.value);
        const maximo = rango.value === '' ? Infinity : Number(rango.value);
        let visibles = 0;
        tarjetas.forEach(tarjeta => {
            const nombre = normalizar(tarjeta.querySelector('h3').textContent);
            const coincide = nombre.includes(consulta) && Number(tarjeta.dataset.precio) <= maximo;
            tarjeta.hidden = !coincide;
            if (coincide) visibles++;
        });
        estado.textContent = `${visibles} de ${tarjetas.length} referencias`;
        aviso.hidden = visibles !== 0;
    }

    /* 04. ORDENACIÓN POR PRECIO
       Creamos una copia con [...tarjetas] para mantener el orden inicial.
       sort compara números; append mueve los nodos existentes sin duplicarlos.
       Los filtros permanecen activos mientras se cambia el orden. */
    function ordenar() {
        const copia = [...tarjetas];
        if (orden.value === 'asc') copia.sort((a, b) => Number(a.dataset.precio) - Number(b.dataset.precio));
        if (orden.value === 'desc') copia.sort((a, b) => Number(b.dataset.precio) - Number(a.dataset.precio));
        copia.forEach(tarjeta => lista.append(tarjeta));
        actualizar();
    }

    /* 05. EVENTOS E INICIALIZACIÓN
       input ocurre al escribir; change ocurre al elegir un precio. */
    buscar.addEventListener('input', actualizar);
    rango.addEventListener('change', actualizar);
    orden.addEventListener('change', ordenar);
    document.getElementById('limpiar').addEventListener('click', () => {
        buscar.value = '';
        rango.value = '';
        orden.value = 'original';
        ordenar();
        buscar.focus();
    });
    actualizar();
    filtros.hidden = false;
})();

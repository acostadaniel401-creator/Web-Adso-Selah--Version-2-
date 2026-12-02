/* =============================================
   SELAH - CONTACTO Y PEDIDOS | BY BIJHANYILLY
   Formulario dual: consulta, pedido, validación y vista previa.
   No se almacena información ni se envía automáticamente.
   ============================================= */
'use strict';
(() => {
    /* 01. DEPENDENCIAS DE CONTACTO
       CONFIG_CONTACTO se define en config-contacto.js.
       WHATSAPP_SELAH se define en whatsapp.js.
       Si falta una dependencia, el formulario permanece protegido. */
    if (typeof CONFIG_CONTACTO === 'undefined' || typeof WHATSAPP_SELAH === 'undefined') return;

    /* 02. REFERENCIAS AL DOM Y ESTADO DEL FORMULARIO
       La función $ es un atajo local para getElementById.
       const conserva la referencia; let permite actualizar el estado. */
    const $ = id => document.getElementById(id);
    const form = $('formulario-contacto');
    if (!form || typeof CATALOGO_SELAH === 'undefined') return;
    const consulta = $('ct-consulta');
    const pedido = $('ct-pedido');
    const resultado = $('ct-resultado');
    const nombre = $('ct-nombre');
    const motivo = $('ct-motivo');
    const referencia = $('ct-referencia');
    const mensaje = $('ct-mensaje');
    const producto = $('ct-producto');
    const cantidad = $('ct-cantidad');
    const municipio = $('ct-municipio');
    const direccion = $('ct-direccion');
    const telefono = $('ct-telefono');
    const detalles = $('ct-detalles');
    const enlaceWhatsApp = $('ct-whatsapp');
    const enlaceCorreo = $('ct-email-mensaje');
    /* CONECTOR DE WHATSAPP: conecta los ID del HTML con el módulo especializado. */
    const canalWhatsApp = WHATSAPP_SELAH.crearCanal({
        numero: CONFIG_CONTACTO.whatsapp,
        enlace: enlaceWhatsApp,
        inactivo: $('ct-whatsapp-inactivo'),
        destino: $('ct-wa-destino'),
        estado: $('ct-estado-whatsapp'),
        alternativa: $('ct-alternativas')
    });
    const camposConsulta = [motivo, referencia, mensaje];
    const camposPedido = [producto, cantidad, municipio, direccion, telefono, detalles];
    const campos = [nombre, ...camposConsulta, ...camposPedido];
    const radios = Array.from(form.querySelectorAll('input[name="modo"]'));
    const motivosPermitidos = Array.from(motivo.options, opcion => opcion.value).filter(Boolean);
    const motivosReferencia = ['Pedidos y entregas', 'Pagos', 'Cambios, garantías y reclamos'];
    let modo = 'consulta';
    let textoPreparado = '';
    let revisionVista = 0;

    /* 03. FUNCIONES DE VALIDACIÓN Y CÁLCULO
       Las expresiones regulares revisan formatos, no identidades reales.
       El precio se obtiene del catálogo, nunca de un texto editable. */
    const longitudValida = (texto, min, max) => texto.trim().length >= min && texto.trim().length <= max;
    const cantidadValida = valor => /^\d+$/.test(valor) && Number.isInteger(Number(valor)) && Number(valor) >= 1 && Number(valor) <= 20;
    const buscarProducto = id => CATALOGO_SELAH.find(item => item.id === id);
    const whatsappValido = canalWhatsApp.disponible;
    const correoValido = /^[^\s@?&#]+@[^\s@?&#]+\.[A-Za-z]{2,}$/.test(CONFIG_CONTACTO.correo);
    const subtotal = (item, unidades) => item.precio * Number(unidades);

    /* 04. CANALES COMERCIALES
       Los canales permanecen inactivos hasta que se configure su valor.
       No se crea el enlace de envío antes de preparar la vista previa. */
    if (whatsappValido) $('ct-info-whatsapp').textContent = `+${CONFIG_CONTACTO.whatsapp}`;
    if (correoValido) $('ct-info-correo').textContent = CONFIG_CONTACTO.correo;
    if (CONFIG_CONTACTO.horario.trim()) $('ct-horario').textContent = CONFIG_CONTACTO.horario;
    if (/^(?:[\w-]+\/)*[\w-]+\.html$/.test(CONFIG_CONTACTO.politicaDatos)) {
        $('ct-politica').href = CONFIG_CONTACTO.politicaDatos;
        $('ct-politica').hidden = false;
    }

    /* 05. CATÁLOGO DINÁMICO
       createElement construye una opción de forma segura.
       textContent escribe texto literal; no interpreta etiquetas HTML. */
    CATALOGO_SELAH.forEach(item => {
        const opcion = document.createElement('option');
        opcion.value = item.id;
        opcion.textContent = `${item.nombre} — ${dineroCOP(item.precio)}`;
        producto.append(opcion);
    });

    /* FICHA DE PRODUCTO Y SUBTOTAL
       Si no hay referencia válida, ocultamos la ficha y no calculamos.
       La multiplicación utiliza enteros para representar pesos colombianos. */
    function actualizarProducto() {
        const item = buscarProducto(producto.value);
        $('ct-ficha').hidden = !item;
        if (item) {
            $('ct-foto').src = item.imagen;
            $('ct-foto').alt = `${item.nombre} de la colección SELAH`;
            $('ct-nombre-producto').textContent = item.nombre;
            $('ct-precio-producto').textContent = `${dineroCOP(item.precio)} por unidad`;
        }
        const valido = item && cantidadValida(cantidad.value) && !cantidad.validity.badInput;
        $('ct-subtotal').textContent = valido ? dineroCOP(subtotal(item, cantidad.value)) : 'Por calcular';
    }

    /* 06. VALIDACIÓN ACCESIBLE
       aria-invalid comunica el error a las tecnologías de asistencia.
       Cada mensaje se relaciona con el campo mediante aria-describedby. */
    function mostrarError(campo, error = '') {
        const destino = $(`error-${campo.name}`);
        if (destino.textContent !== error) destino.textContent = error;
        if (error) campo.setAttribute('aria-invalid', 'true');
        else campo.removeAttribute('aria-invalid');
        return error === '';
    }
    function validar(campo) {
        if (campo.matches(':disabled')) return mostrarError(campo);
        const valor = campo.value;
        let error = '';
        if (campo === nombre && !longitudValida(valor, 2, 80)) error = 'Escribe un nombre de 2 a 80 caracteres.';
        if (campo === motivo && !motivosPermitidos.includes(valor)) error = 'Selecciona un motivo de consulta.';
        if (campo === referencia && valor.length > 60) error = 'Máximo 60 caracteres.';
        if (campo === mensaje && !longitudValida(valor, 10, 800)) error = 'Escribe un mensaje de 10 a 800 caracteres.';
        if (campo === producto && !buscarProducto(valor)) error = 'Selecciona un bolso del catálogo.';
        if (campo === cantidad && (!cantidadValida(valor) || campo.validity.badInput)) error = 'Ingresa un número entero entre 1 y 20.';
        if (campo === municipio && !longitudValida(valor, 2, 80)) error = 'Escribe un municipio de 2 a 80 caracteres.';
        if (campo === direccion && !longitudValida(valor, 5, 180)) error = 'Escribe una dirección de 5 a 180 caracteres.';
        if (campo === telefono && valor.trim()) {
            const digitos = valor.replace(/[^\d]/g, '');
            if (!/^\+?[\d\s()-]+$/.test(valor.trim()) || digitos.length < 7 || digitos.length > 15 || valor.length > 25) error = 'Escribe un teléfono de 7 a 15 dígitos o deja el campo vacío.';
        }
        if (campo === detalles && valor.length > 300) error = 'Máximo 300 caracteres.';
        return mostrarError(campo, error);
    }

    /* 07. CAMBIO DE MODALIDAD Y REFERENCIA CONDICIONAL
       hidden oculta visualmente; disabled excluye los campos inactivos.
       Los datos de un modo no se incluyen en el ticket del otro. */
    function actualizarReferencia() {
        const mostrar = modo === 'consulta' && motivosReferencia.includes(motivo.value);
        $('ct-referencia-grupo').hidden = !mostrar;
        referencia.disabled = !mostrar;
        if (!mostrar) mostrarError(referencia);
    }
    function invalidarVista() {
        // Una edición invalida los enlaces y la vista previa anteriores.
        revisionVista++;
        resultado.hidden = true;
        textoPreparado = '';
        canalWhatsApp.limpiar();
        enlaceCorreo.hidden = true;
        enlaceCorreo.removeAttribute('href');
        ['ct-vista', 'ct-aviso-canal', 'ct-estado-copia', 'ct-estado'].forEach(id => { $(id).textContent = ''; });
    }
    function cambiarModo(nuevoModo) {
        modo = nuevoModo === 'pedido' ? 'pedido' : 'consulta';
        radios.forEach(radio => { radio.checked = radio.value === modo; });
        consulta.hidden = consulta.disabled = modo !== 'consulta';
        pedido.hidden = pedido.disabled = modo !== 'pedido';
        [...camposConsulta, ...camposPedido].forEach(campo => mostrarError(campo));
        actualizarReferencia();
        actualizarProducto();
        $('ct-preparar').textContent = modo === 'pedido' ? 'Preparar pedido' : 'Preparar mensaje';
        invalidarVista();
    }

    /* 08. EVENTOS DEL USUARIO
       addEventListener escucha acciones sin mezclar código con el HTML. */
    radios.forEach(radio => radio.addEventListener('change', () => { if (radio.checked) cambiarModo(radio.value); }));
    campos.forEach(campo => {
        campo.addEventListener('blur', () => validar(campo));
        campo.addEventListener(campo.tagName === 'SELECT' ? 'change' : 'input', () => {
            invalidarVista();
            if (campo === motivo) actualizarReferencia();
            if (campo === producto || campo === cantidad) actualizarProducto();
            if (campo === mensaje) $('ct-contador').textContent = `${mensaje.value.length} / 800`;
            validar(campo);
        });
    });
    document.querySelectorAll('[data-modo]').forEach(enlace => {
        enlace.addEventListener('click', () => {
            cambiarModo(enlace.dataset.modo);
            if (motivosPermitidos.includes(enlace.dataset.motivo)) {
                motivo.value = enlace.dataset.motivo;
                actualizarReferencia();
            }
            (modo === 'pedido' ? producto : nombre).focus({preventScroll: true});
        });
    });

    /* 09. CONSTRUCCIÓN DEL TICKET
       join('\n') une las líneas. trim() elimina espacios externos.
       Solo se incorporan los campos activos y previamente validados. */
    function redactar() {
        const lineas = ['Hola, SELAH – BY BIJHANYILLY.', '', modo === 'pedido' ? 'SOLICITUD DE PEDIDO' : 'CONSULTA', `Nombre: ${nombre.value.trim()}`];
        if (modo === 'consulta') {
            lineas.push(`Motivo: ${motivo.value}`);
            if (!referencia.disabled && referencia.value.trim()) lineas.push(`Referencia: ${referencia.value.trim()}`);
            lineas.push('', `Consulta: ${mensaje.value.trim()}`);
        } else {
            const item = buscarProducto(producto.value);
            lineas.push(`Producto: ${item.nombre}`, `Referencia: ${item.id}`, `Precio unitario: ${dineroCOP(item.precio)}`, `Cantidad: ${Number(cantidad.value)}`, `Subtotal de productos: ${dineroCOP(subtotal(item, cantidad.value))}`, '', `Municipio: ${municipio.value.trim()}`, `Dirección: ${direccion.value.trim()}`);
            if (telefono.value.trim()) lineas.push(`Teléfono: ${telefono.value.trim()}`);
            if (detalles.value.trim()) lineas.push(`Detalles: ${detalles.value.trim()}`);
            lineas.push('', 'Por favor confirma disponibilidad, envío, total definitivo y medios de pago.', 'Solicitud pendiente de confirmación. No se ha realizado ningún pago.');
        }
        return lineas.join('\n');
    }

    /* 10. PREPARACIÓN Y ENLACES DE COMUNICACIÓN
       preventDefault evita el envío HTTP del formulario.
       encodeURIComponent convierte el texto en un parámetro URL seguro.
       Abrir WhatsApp no equivale a enviar; el usuario decide cuándo hacerlo. */
    form.addEventListener('submit', evento => {
        evento.preventDefault();
        invalidarVista();
        const activos = [nombre, ...(modo === 'pedido' ? camposPedido : camposConsulta)];
        const invalidos = activos.filter(campo => !validar(campo));
        if (invalidos.length) {
            $('ct-estado').textContent = 'Revisa los campos indicados antes de continuar.';
            invalidos[0].focus();
            return;
        }
        textoPreparado = redactar();
        $('ct-vista').textContent = textoPreparado;
        $('ct-titulo-resultado').textContent = modo === 'pedido' ? 'Tu solicitud está lista.' : 'Tu mensaje está listo.';
        $('ct-tipo-ticket').textContent = modo === 'pedido' ? 'Solicitud de pedido' : 'Consulta comercial';
        $('ct-whatsapp-texto').textContent = modo === 'pedido' ? 'Enviar pedido por WhatsApp' : 'Enviar por WhatsApp';
        resultado.hidden = false;
        const canalPreparado = canalWhatsApp.preparar(textoPreparado);
        if (correoValido) {
            const asunto = modo === 'pedido' ? 'Solicitud de pedido SELAH' : `Consulta SELAH: ${motivo.value}`;
            enlaceCorreo.href = `mailto:${CONFIG_CONTACTO.correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(textoPreparado)}`;
            enlaceCorreo.hidden = false;
        }
        $('ct-aviso-canal').textContent = canalPreparado
            ? 'Se abrirá WhatsApp en otra pestaña o en la aplicación. Revisa el destinatario y pulsa Enviar allí. Tu solicitud aún no se ha enviado.'
            : 'El canal de WhatsApp aún no está habilitado. Puedes conservar el texto o usar el correo si está disponible, en Otras opciones.';
        $('ct-estado').textContent = 'Mensaje preparado; todavía no se ha enviado.';
        $('ct-titulo-resultado').focus();
    });

    /* COMPROBACIÓN FINAL DEL CLIC EN WHATSAPP
       No hay envío automático. Antes de abrir el enlace comprobamos
       que los datos actuales siguen siendo los del ticket revisado.
       Si cambiaron por autocompletado, se exige una nueva revisión. */
    enlaceWhatsApp.addEventListener('click', evento => {
        const activos = [nombre, ...(modo === 'pedido' ? camposPedido : camposConsulta)];
        if (resultado.hidden || !textoPreparado || activos.some(campo => !validar(campo)) || redactar() !== textoPreparado) {
            evento.preventDefault();
            invalidarVista();
            $('ct-estado').textContent = 'Los datos cambiaron. Prepara y revisa nuevamente tu mensaje.';
            $('ct-preparar').focus();
            return;
        }
        // El enlace nativo abre WhatsApp. No conocemos el resultado del envío.
        canalWhatsApp.indicarApertura();
    });

    /* 11. EDICIÓN Y PORTAPAPELES
       async/await permite esperar el resultado de la copia.
       try/catch ofrece una alternativa si el navegador la bloquea. */
    $('ct-editar').addEventListener('click', () => {
        invalidarVista();
        (modo === 'pedido' ? producto : mensaje).focus();
    });
    $('ct-copiar').addEventListener('click', async () => {
        if (!textoPreparado) return;
        const revision = revisionVista;
        try {
            if (!navigator.clipboard) throw new Error('Portapapeles no disponible');
            await navigator.clipboard.writeText(textoPreparado);
            if (revision === revisionVista) $('ct-estado-copia').textContent = 'Mensaje copiado al portapapeles.';
        } catch {
            if (revision !== revisionVista) return;
            const seleccion = window.getSelection();
            if (seleccion) {
                const rango = document.createRange();
                rango.selectNodeContents($('ct-vista'));
                seleccion.removeAllRanges();
                seleccion.addRange(rango);
            }
            $('ct-estado-copia').textContent = 'Copia manualmente el texto seleccionado de la vista previa.';
        }
    });

    /* 12. INICIALIZACIÓN Y PRESELECCIÓN DESDE EL CATÁLOGO
       URLSearchParams interpreta ?modo=pedido&producto=beige.
       Solo se aceptan identificadores existentes, no precios externos. */
    const parametros = new URLSearchParams(window.location.search);
    const itemInicial = buscarProducto(parametros.get('producto'));
    cambiarModo(parametros.get('modo') === 'pedido' || itemInicial ? 'pedido' : 'consulta');
    if (modo === 'pedido' && itemInicial) producto.value = itemInicial.id;
    actualizarProducto();
    $('ct-contador').textContent = `${mensaje.value.length} / 800`;
    $('ct-inicializacion').hidden = true;
    form.hidden = false;
})();

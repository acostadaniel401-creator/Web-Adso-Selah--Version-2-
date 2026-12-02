/* =============================================
   SELAH - CATÁLOGO COMERCIAL | DATOS COMPARTIDOS
   Las referencias y precios proceden del catálogo original.
   Los importes son enteros en pesos colombianos (COP).
   ============================================= */
'use strict';

/* Object.freeze evita cambios accidentales en los datos durante la ejecución.
   El HTML de Inicio y Productos conserva contenido estático para funcionar sin JS.
   Si se actualiza un precio, sincronizar las tarjetas y ejecutar las pruebas. */
const CATALOGO_SELAH = Object.freeze([
    Object.freeze({"id": "beige", "nombre": "Bolso color beige", "precio": 70000, "imagen": "img/beige.jpg", "descripcion": "Elegante y perfecto para tu día a día."}),
    Object.freeze({"id": "negro", "nombre": "Bolso color negro", "precio": 70000, "imagen": "img/Negro.jpg", "descripcion": "Un diseño clásico y casual."}),
    Object.freeze({"id": "negro-grande", "nombre": "Bolso negro grande", "precio": 80000, "imagen": "img/NegroC.jpg", "descripcion": "Ideal para tus salidas elegantes."}),
    Object.freeze({"id": "lila", "nombre": "Bolso color lila", "precio": 80000, "imagen": "img/lila.jpg", "descripcion": "Moderno, delicado y especial."}),
    Object.freeze({"id": "blanco", "nombre": "Bolso color blanco", "precio": 85000, "imagen": "img/blanco.jpg", "descripcion": "Perfecto para combinar tus outfits."}),
    Object.freeze({"id": "gorgona", "nombre": "Bolso color gorgona", "precio": 70000, "imagen": "img/gorgona.jpg", "descripcion": "Un diseño llamativo y diferente."}),
    Object.freeze({"id": "cafe", "nombre": "Bolso café y negro", "precio": 85000, "imagen": "img/cafe.jpg", "descripcion": "Elegancia para cualquier ocasión."}),
    Object.freeze({"id": "ladrillo", "nombre": "Bolso color ladrillo", "precio": 85000, "imagen": "img/ladrillo.jpg", "descripcion": "Un diseño moderno y casual."})
]);

/* FORMATO MONETARIO: Intl aplica los separadores de miles de Colombia. */
const dineroCOP = importe => new Intl.NumberFormat('es-CO', {
    style: 'currency', currency: 'COP', maximumFractionDigits: 0, minimumFractionDigits: 0
}).format(importe) + ' COP';

import puntosVerdes from "./puntosVerdes.js";
import puntosVerdesVidrio from "./puntosVidrio.js";

const LATITUD_OSORNO = -40.58;
const LONGITUD_OSORNO = -73.11;
const ZOOM_INICIAL = 13;

// Icono del marcador de los puntos verdes
const IconoVerde = L.icon({
    iconUrl: 'https://cdn.rawgit.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

// Icono del marcador del usuario
const IconoUsuario = L.icon({
    iconUrl: 'https://cdn.rawgit.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

function inicializarMapa() {
    const mapa = L.map('map', { attributionControl: false }).setView([LATITUD_OSORNO, LONGITUD_OSORNO], ZOOM_INICIAL);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: ''
    }).addTo(mapa);

    const marcadoresLayer = L.layerGroup().addTo(mapa);

    const todosLosPuntos = [...puntosVerdes, ...puntosVerdesVidrio];
    const marcadores = []; // Store markers to access them programmatically

    function mostrarInfoPunto(punto, distancia = null) {
        $("#descFaseUno").addClass("d-none");
        $("#descFaseDos").removeClass("d-none");
        $("#nombrePunto").text(String(punto.nombre));
        $("#direccionPunto").text(String(punto.direccion));
        $("#materialPunto").text(punto.material ? punto.material.join(', ') : 'No especificado');
        $("#latitudPunto").text(String(punto.lat));
        $("#longitudPunto").text(String(punto.lng));

        if (distancia !== null) {
            let textoDistancia;
            if (distancia > 1000) {
                textoDistancia = (distancia / 1000).toFixed(2) + " km";
            } else {
                textoDistancia = Math.round(distancia) + " m";
            }
            $("#distanciaPunto").text(textoDistancia);
        } else {
            // If we don't pass distance (e.g. static click without user location),
            // and we have a user marker, we might want to recalc it here, 
            // but for now let's leave it as "recalc needed" or just cleared/preserved if handled by caller.
            // The original code calculated it on click if markerUsuario existed.
            if (typeof marcadorUsuario !== 'undefined' && marcadorUsuario) {
                const latLngUsuario = marcadorUsuario.getLatLng();
                const latLngPunto = L.latLng(punto.lat, punto.lng);
                const dis = latLngUsuario.distanceTo(latLngPunto);
                let textoDistancia;
                if (dis > 1000) {
                    textoDistancia = (dis / 1000).toFixed(2) + " km";
                } else {
                    textoDistancia = Math.round(dis) + " m";
                }
                $("#distanciaPunto").text(textoDistancia);
            } else {
                $("#distanciaPunto").text("Ubicación no definida");
            }
        }
    }

    function renderMarkers(puntos) {
        marcadoresLayer.clearLayers();
        marcadores.length = 0; // Clear stored markers

        puntos.forEach(function (punto) {
            // se crean los marcadores ESTATICOS de puntos verdes 
            const marcador = L.marker([punto.lat, punto.lng], { icon: IconoVerde }).addTo(marcadoresLayer);
            marcador.bindPopup(`
                <h3>${punto.nombre}</h3>
                <p>${punto.direccion}</p>
            `);

            // Store reference to marker and point data
            marcadores.push({ marker: marcador, punto: punto });

            marcador.on('click', function (e) {
                mostrarInfoPunto(punto);
            });
        });
    }

    renderMarkers(todosLosPuntos);

    const inputBusqueda = document.querySelector('#buscarPorMaterial');  // este es el input de busqueda por material


    let marcadorUsuario;

    async function buscarDireccion(direccion) {
        if (!direccion) return;

        // Agregar "Osorno, Chile" para mejorar la precisión si el usuario no lo especifica
        const query = `${direccion}, Osorno, Chile`;
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`;

        try {
            const response = await fetch(url);
            const data = await response.json();

            if (data && data.length > 0) {
                const lat = parseFloat(data[0].lat);
                const lon = parseFloat(data[0].lon);
                // User location
                const latLngUsuario = L.latLng(lat, lon);

                if (marcadorUsuario) {
                    mapa.removeLayer(marcadorUsuario);
                }

                marcadorUsuario = L.marker([lat, lon], { icon: IconoUsuario }).addTo(mapa);
                marcadorUsuario.bindPopup(`<b>Tu Ubicación</b><br>${data[0].display_name}`).openPopup();

                // Find nearest point
                let minDistancia = Infinity;
                let puntoMasCercano = null;
                let marcadorMasCercano = null;

                marcadores.forEach(item => {
                    const latLngPunto = item.marker.getLatLng();
                    const distancia = latLngUsuario.distanceTo(latLngPunto);
                    if (distancia < minDistancia) {
                        minDistancia = distancia;
                        puntoMasCercano = item.punto;
                        marcadorMasCercano = item.marker;
                    }
                });

                if (puntoMasCercano && marcadorMasCercano) {
                    // Update UI with nearest point info
                    mostrarInfoPunto(puntoMasCercano, minDistancia);

                    // Center map on nearest point (or fit bounds to show both)
                    // The user asked to "centre en el punto mas cercano"
                    // But usually it's good to see both. Let's stick to the request strictly: "centre en el punto mas sercano"
                    // However, normally "center on X" implies X is in the middle. 
                    // Let's setView to the nearest point, but maybe with a zoom that shows context if it's close.
                    // Or let's just flyTo the nearest point.

                    // Actually, often "show me the nearest" implies "take me there".
                    mapa.setView(marcadorMasCercano.getLatLng(), 15);
                    marcadorMasCercano.openPopup();
                } else {
                    mapa.setView([lat, lon], 15);
                }

            } else {
                alert("No se encontró la dirección.");
            }
        } catch (error) {
            console.error("Error al buscar la dirección:", error);
            alert("Hubo un error al buscar la dirección.");
        }
    }

    const btnBuscarDireccion = document.getElementById('btnBuscarDireccion');
    const inputDireccion = document.getElementById('inputDireccion');

    if (btnBuscarDireccion && inputDireccion) {
        btnBuscarDireccion.addEventListener('click', () => {
            buscarDireccion(inputDireccion.value);
        });

        inputDireccion.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                buscarDireccion(inputDireccion.value);
            }
        });
    }
    const selectMaterial = document.getElementById('buscarPorMaterial');

    // Obtener materiales únicos
    const materialesUnicos = [...new Set(todosLosPuntos.flatMap(punto => punto.material || []))].sort();

    // Llenar el select
    if (selectMaterial) {
        materialesUnicos.forEach(material => {
            const option = document.createElement('option');
            option.value = material;
            option.textContent = material;
            selectMaterial.appendChild(option);
        });

        selectMaterial.addEventListener('change', function (e) {
            const materialSeleccionado = e.target.value;
            if (materialSeleccionado === "") {
                renderMarkers(todosLosPuntos);
            } else {
                const filtrados = todosLosPuntos.filter(punto =>
                    punto.material && punto.material.includes(materialSeleccionado)
                );
                renderMarkers(filtrados);
            }
        });
    }
}

document.addEventListener('DOMContentLoaded', inicializarMapa);

$(document).ready(function () {
    console.log("ready");
});
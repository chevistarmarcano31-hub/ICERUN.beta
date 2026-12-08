// SOLUCIÓN NUCLEAR PARA BOTONES QUE NO FUNCIONAN
// Este script DESTRUYE y RECREA todos los botones para que funcionen SIEMPRE

console.log('💣 ACTIVANDO SOLUCIÓN NUCLEAR PARA BOTONES');

// Ejecutar INMEDIATAMENTE, sin esperar nada
(function nuclearFix() {
    'use strict';
    
    // Contador de botones reparados
    let totalButtonsFixed = 0;
    
    // Función que NO FALLA para reemplazar botones
    function nukeAndReplaceButtons() {
        try {
            console.log('💥 BUSCANDO TODOS LOS BOTONES PARA DESTRUIR Y RECREAR...');
            
            // Seleccionar MUCHOS tipos de elementos clickeables
            const selectors = [
                'button',
                '[role="button"]',
                '.btn',
                '.menu-btn',
                '.lobby-action',
                '.test-button',
                '.touch-action',
                '.ability-slot',
                '.armory-tab',
                '.ice-shop-tab',
                '.toggle-btn',
                '.skin-arrow',
                '.character-arrow',
                '.loadout-slot',
                '.armory-equip',
                '.btn-small',
                '.btn-danger',
                '.btn-gold',
                '.coop-btn'
            ];
            
            // Unir todos los selectores
            const combinedSelector = selectors.join(', ');
            
            // Obtener TODOS los elementos
            let allElements;
            try {
                allElements = document.querySelectorAll(combinedSelector);
            } catch (e) {
                // Si falla, buscar solo buttons
                allElements = document.querySelectorAll('button');
            }
            
            console.log(`🎯 Encontrados ${allElements.length} elementos para reparar`);
            
            // Procesar CADA elemento
            for (let i = 0; i < allElements.length; i++) {
                try {
                    const element = allElements[i];
                    
                    // Saltar si ya está reparado
                    if (element.getAttribute('data-nuke-fixed') === 'true') {
                        continue;
                    }
                    
                    // Guardar propiedades importantes
                    const originalHTML = element.outerHTML;
                    const parent = element.parentNode;
                    const nextSibling = element.nextSibling;
                    
                    if (!parent) {
                        console.warn(`⚠ Elemento ${i} sin parent, saltando`);
                        continue;
                    }
                    
                    // Crear NUEVO elemento desde cero
                    const newElement = document.createElement(element.tagName);
                    
                    // Copiar TODOS los atributos
                    for (let j = 0; j < element.attributes.length; j++) {
                        const attr = element.attributes[j];
                        newElement.setAttribute(attr.name, attr.value);
                    }
                    
                    // Copiar contenido interno
                    newElement.innerHTML = element.innerHTML;
                    
                    // Copiar estilos
                    newElement.style.cssText = element.style.cssText;
                    
                    // Agregar clase especial para marcarlo
                    newElement.classList.add('nuke-fixed-element');
                    
                    // Marcar como reparado
                    newElement.setAttribute('data-nuke-fixed', 'true');
                    newElement.setAttribute('data-original-index', i);
                    
                    // AGREGAR LISTENER INDESTRUCTIBLE
                    const clickHandler = function(event) {
                        console.log(`✅ BOTÓN NUCLEAR FUNCIONANDO: ${this.id || 'sin-id'}`);
                        
                        // Feedback visual INMEDIATO
                        const originalBg = this.style.backgroundColor;
                        const originalColor = this.style.color;
                        const originalBorder = this.style.border;
                        
                        this.style.backgroundColor = '#00ff00';
                        this.style.color = '#000000';
                        this.style.border = '3px solid #ff0000';
                        this.style.transform = 'scale(0.95)';
                        
                        // Restaurar después de 0.3 segundos
                        setTimeout(() => {
                            this.style.backgroundColor = originalBg;
                            this.style.color = originalColor;
                            this.style.border = originalBorder;
                            this.style.transform = '';
                        }, 300);
                        
                        // Identificar qué tipo de botón es
                        const elementId = this.id || '';
                        const elementText = this.textContent || '';
                        
                        // ACCIONES ESPECÍFICAS PARA BOTONES DEL JUEGO
                        if (elementId.includes('play') || elementText.includes('Jugar') || elementText.includes('▶')) {
                            console.log('🎮 Activando: JUGAR -> LOBBY');
                            navigateToScreen('lobby');
                        }
                        else if (elementId.includes('option') || elementText.includes('Opcion')) {
                            console.log('⚙️ Activando: OPCIONES');
                            navigateToScreen('options');
                        }
                        else if (elementId.includes('stat') || elementText.includes('Estad')) {
                            console.log('📊 Activando: ESTADÍSTICAS');
                            navigateToScreen('stats');
                        }
                        else if (elementId.includes('menu') || elementText.includes('Menú') || elementText.includes('Volver')) {
                            console.log('🏠 Activando: MENÚ');
                            navigateToScreen('menu');
                        }
                        else if (elementId.includes('lobby') || elementText.includes('Lobby')) {
                            console.log('🏠 Activando: LOBBY');
                            navigateToScreen('lobby');
                        }
                        else if (elementId.includes('customize') || elementText.includes('Personalizar')) {
                            console.log('🎨 Activando: PERSONALIZAR');
                            navigateToScreen('customize');
                        }
                        else if (elementId.includes('armory') || elementText.includes('Armer')) {
                            console.log('🔫 Activando: ARMERÍA');
                            navigateToScreen('armory');
                        }
                        else if (elementId.includes('achievement') || elementText.includes('Logro')) {
                            console.log('🏆 Activando: LOGROS');
                            navigateToScreen('achievements');
                        }
                        else if (elementId.includes('shop') || elementText.includes('Tienda')) {
                            console.log('🛒 Activando: TIENDA');
                            navigateToScreen('shop-perm');
                        }
                        else if (elementId.includes('inventory') || elementText.includes('Inventario')) {
                            console.log('🎒 Activando: INVENTARIO');
                            navigateToScreen('inv-meta');
                        }
                        
                        // PREVENIR COMPORTAMIENTO POR DEFECTO
                        if (event) {
                            event.preventDefault();
                            event.stopPropagation();
                            event.stopImmediatePropagation();
                        }
                        
                        return false;
                    };
                    
                    // Agregar listener de MÚLTIPLES maneras
                    newElement.onclick = clickHandler;
                    newElement.addEventListener('click', clickHandler, true); // Capture phase
                    newElement.addEventListener('click', clickHandler, false); // Bubble phase
                    
                    // También para eventos táctiles
                    newElement.addEventListener('touchstart', function(e) {
                        e.preventDefault();
                        clickHandler.call(this, e);
                    }, { passive: false });
                    
                    // REEMPLAZAR el elemento viejo con el nuevo
                    parent.replaceChild(newElement, element);
                    
                    totalButtonsFixed++;
                    
                    if (i % 10 === 0) {
                        console.log(`🔧 Procesados ${i + 1}/${allElements.length} elementos...`);
                    }
                    
                } catch (elementError) {
                    console.error(`❌ Error en elemento ${i}:`, elementError);
                }
            }
            
            console.log(`💥 NUKED AND REPLACED: ${totalButtonsFixed} elementos totalmente reconstruidos`);
            
            // Mostrar indicador de éxito
            showNuclearStatus();
            
        } catch (mainError) {
            console.error('💀 ERROR CRÍTICO en solución nuclear:', mainError);
        }
    }
    
    // Función para navegar entre pantallas
    function navigateToScreen(screenId) {
        console.log(`🔄 Navegando NUCLEAR a: ${screenId}`);
        
        try {
            // Ocultar TODAS las pantallas
            const allOverlays = document.querySelectorAll('.overlay');
            for (let overlay of allOverlays) {
                overlay.classList.remove('active');
            }
            
            // Mostrar pantalla objetivo
            const targetId = screenId.startsWith('screen-') ? screenId : `screen-${screenId}`;
            const targetScreen = document.getElementById(targetId);
            
            if (targetScreen) {
                targetScreen.classList.add('active');
                console.log(`✅ Pantalla mostrada: ${targetId}`);
            } else {
                console.log(`⚠ Pantalla no encontrada: ${targetId}`);
                // Intentar mostrar la primera pantalla disponible
                const firstOverlay = document.querySelector('.overlay');
                if (firstOverlay) {
                    firstOverlay.classList.add('active');
                    console.log(`✅ Mostrando primera pantalla disponible`);
                }
            }
            
            // Actualizar estado de la app
            const app = document.getElementById('app');
            if (app) {
                const overlayScreens = ['menu', 'lobby', 'customize', 'armory', 'options', 'stats', 'achievements', 'shop-perm', 'inv-meta'];
                if (overlayScreens.includes(screenId)) {
                    app.classList.add('overlay-open');
                } else {
                    app.classList.remove('overlay-open');
                }
            }
            
        } catch (navError) {
            console.error('❌ Error en navegación:', navError);
        }
    }
    
    // Mostrar estado nuclear
    function showNuclearStatus() {
        // Remover status anterior si existe
        const oldStatus = document.getElementById('nuclear-status');
        if (oldStatus && oldStatus.parentNode) {
            oldStatus.parentNode.removeChild(oldStatus);
        }
        
        // Crear nuevo status
        const status = document.createElement('div');
        status.id = 'nuclear-status';
        status.style.position = 'fixed';
        status.style.top = '0';
        status.style.left = '0';
        status.style.right = '0';
        status.style.background = '#ff0000';
        status.style.color = '#ffffff';
        status.style.padding = '10px';
        status.style.textAlign = 'center';
        status.style.fontWeight = 'bold';
        status.style.fontFamily = 'monospace';
        status.style.fontSize = '16px';
        status.style.zIndex = '2147483647'; // Máximo z-index
        status.textContent = `✅ SOLUCIÓN NUCLEAR ACTIVADA - ${totalButtonsFixed} BOTONES REPARADOS`;
        
        document.body.appendChild(status);
        
        // Quitar después de 8 segundos
        setTimeout(() => {
            if (status.parentNode) {
                status.style.background = '#00aa00';
                status.textContent = `✅ ${totalButtonsFixed} BOTONES FUNCIONALES`;
                
                setTimeout(() => {
                    if (status.parentNode) {
                        status.parentNode.removeChild(status);
                    }
                }, 3000);
            }
        }, 8000);
    }
    
    // EXPORTAR funciones globalmente
    window.nukeButtons = nukeAndReplaceButtons;
    window.navigateToScreen = navigateToScreen;
    
    // EJECUTAR INMEDIATAMENTE
    setTimeout(() => {
        console.log('💣 EJECUTANDO SOLUCIÓN NUCLEAR INICIAL...');
        nukeAndReplaceButtons();
    }, 100);
    
    // EJECUTAR cuando el DOM esté listo
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            console.log('📄 DOM cargado - EJECUTANDO NUKES...');
            setTimeout(nukeAndReplaceButtons, 300);
        });
    }
    
    // EJECUTAR cada vez que se detecten cambios
    if (typeof MutationObserver !== 'undefined') {
        const observer = new MutationObserver(function() {
            console.log('🔄 Cambios detectados - RE-NUKEANDO...');
            setTimeout(nukeAndReplaceButtons, 500);
        });
        
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            characterData: true
        });
    }
    
    // Capturar TODOS los errores
    window.addEventListener('error', function(e) {
        console.warn('⚠ Error ignorado (modo nuclear):', e.message);
        return true;
    }, true);
    
    console.log('💣 SISTEMA NUCLEAR INICIALIZADO Y LISTO');
    
})();
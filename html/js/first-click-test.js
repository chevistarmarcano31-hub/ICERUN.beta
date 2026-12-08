// PRIMER SCRIPT - Test básico de clics
// Se ejecuta INMEDIATAMENTE cuando se carga

console.log('🟡 PRIMER SCRIPT CARGADO - Test de clics');

// Ejecutar inmediatamente
(function() {
    'use strict';
    
    console.log('🟡 INICIANDO TEST DE CLICS BÁSICO');
    
    // Agregar un listener GLOBAL para capturar TODOS los clics
    document.addEventListener('click', function(event) {
        console.log('🎯 CLICK GLOBAL DETECTADO en:', event.target);
        console.log('  - Tag:', event.target.tagName);
        console.log('  - ID:', event.target.id);
        console.log('  - Clases:', event.target.className);
        console.log('  - Texto:', event.target.textContent?.substring(0, 50));
        
        // Marcar visualmente dónde se hizo clic
        event.target.style.outline = '5px solid red';
        setTimeout(() => {
            event.target.style.outline = '';
        }, 500);
    }, true); // Usar capture phase
    
    // También capturar eventos táctiles
    document.addEventListener('touchstart', function(event) {
        console.log('📱 TOUCH DETECTADO');
        if (event.targetTouches.length > 0) {
            const touch = event.targetTouches[0];
            const element = document.elementFromPoint(touch.clientX, touch.clientY);
            if (element) {
                console.log('  - Elemento tocado:', element.tagName, element.id);
                element.style.outline = '5px solid blue';
                setTimeout(() => {
                    element.style.outline = '';
                }, 500);
            }
        }
    }, true);
    
    // Función simple para probar botones específicos
    function testSpecificButtons() {
        console.log('🟡 Buscando botones específicos...');
        
        const testButtons = [
            'btn-play',
            'btn-options', 
            'btn-stats',
            'btn-achievements',
            'btn-new-run',
            'btn-customize'
        ];
        
        testButtons.forEach(id => {
            const btn = document.getElementById(id);
            if (btn) {
                console.log(`✅ Botón encontrado: ${id}`);
                
                // Agregar listener MUY simple
                btn.addEventListener('click', function(e) {
                    console.log(`🎯 CLICK CONFIRMADO en ${id}`);
                    alert(`¡Botón ${id} funciona!`);
                    e.preventDefault();
                    e.stopPropagation();
                });
                
                // Marcar visualmente
                btn.style.border = '3px solid yellow';
                btn.style.backgroundColor = '#ffff0055';
            } else {
                console.log(`❌ Botón NO encontrado: ${id}`);
            }
        });
    }
    
    // Ejecutar cuando sea posible
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            console.log('🟡 DOM CARGADO - probando botones');
            setTimeout(testSpecificButtons, 100);
        });
    } else {
        console.log('🟡 DOM ya cargado - probando botones');
        setTimeout(testSpecificButtons, 100);
    }
    
    // Capturar errores
    window.addEventListener('error', function(e) {
        console.error('🟡 ERROR GLOBAL:', e.message, 'en', e.filename);
    });
    
    console.log('🟡 TEST DE CLICS CONFIGURADO');
})();
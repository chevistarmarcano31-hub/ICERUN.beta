// Script para corregir problemas de codificación en tiempo de ejecución
document.addEventListener('DOMContentLoaded', function() {
    console.log('Aplicando correcciones de codificación...');
    
    // Función para corregir la codificación de un texto
    function fixEncoding(text) {
        if (!text) return text;
        
        // Tabla de reemplazos
        const replacements = {
            // Emojis y símbolos mal codificados
            'â„ï¸': '❄️',
            'ðŸ’¨': '💨',
            'ðŸ—¡ï¸': '🗡️',
            'â˜„ï¸': '☄️',
            'ðŸ›¡ï¸': '🛡️',
            'â€¹': '‹',
            'â€º': '›',
            'â–¶': '▶',
            'â†': '←',
            'âœ•': '✗',
            'â†»': '↛',
            'ðŸ”Œ': '🔌',
            'ðŸŽ¨': '🎨',
            'ðŸŽ’': '🎒',
            'ðŸ“ˆ': '📨',
            'ðŸŒ«': '🌫️',
            'ðŸ›¡': '🛡️',
            'ðŸŽ›': '🎛️',
            'ðŸ“Š': '📊',
            'ðŸ†': '🏆',
            
            // Caracteres españoles mal codificados
            'bÃ¡sico': 'básico',
            'RÃ¡faga': 'Ráfaga',
            'estÃ©ticas': 'estéticas',
            'estadÃ­sticas': 'estadísticas',
            'Ã¡': 'á',
            'Ã©': 'é',
            'Ã­': 'í',
            'Ã³': 'ó',
            'Ãº': 'ú',
            'Ã±': 'ñ',
            'Ã': 'Á',
            'Ã‰': 'É',
            'Ã': 'Í',
            'Ã“': 'Ó',
            'Ãš': 'Ú',
            'Ã': 'Ñ',
            'Â·': '·',
            'Â´': "'"
        };
        
        let result = text;
        for (const [bad, good] of Object.entries(replacements)) {
            result = result.replace(new RegExp(escapeRegExp(bad), 'g'), good);
        }
        
        return result;
    }
    
    // Función para escapar caracteres especiales en expresiones regulares
    function escapeRegExp(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    
    // Corregir todos los nodos de texto en el documento
    function walkNodes(node) {
        if (node.nodeType === Node.TEXT_NODE) {
            const original = node.nodeValue;
            const fixed = fixEncoding(original);
            if (fixed !== original) {
                node.nodeValue = fixed;
            }
        } else if (node.nodeType === Node.ELEMENT_NODE) {
            // También corregir atributos que puedan contener texto
            if (node.title) {
                node.title = fixEncoding(node.title);
            }
            if (node.getAttribute('aria-label')) {
                node.setAttribute('aria-label', fixEncoding(node.getAttribute('aria-label')));
            }
            if (node.getAttribute('placeholder')) {
                node.setAttribute('placeholder', fixEncoding(node.getAttribute('placeholder')));
            }
            
            // Procesar hijos
            for (let child of node.childNodes) {
                walkNodes(child);
            }
        }
    }
    
    // Iniciar el proceso
    walkNodes(document.body);
    
    console.log('Correcciones de codificación aplicadas');
    
    // También corregir el título de la página
    document.title = fixEncoding(document.title);
});

// También corregir textos que se carguen dinámicamente
if (typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            if (mutation.type === 'childList') {
                mutation.addedNodes.forEach(function(node) {
                    if (node.nodeType === Node.TEXT_NODE) {
                        const original = node.nodeValue;
                        const fixed = original
                            .replace(/â„ï¸/g, '❄️')
                            .replace(/bÃ¡sico/g, 'básico')
                            .replace(/estÃ©ticas/g, 'estéticas');
                        
                        if (fixed !== original) {
                            node.nodeValue = fixed;
                        }
                    }
                });
            }
        });
    });
    
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
}
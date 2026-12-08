// UI MINIMAL PARA ICE RUN
// Solo maneja botones - nada más

const UIMinimal = {
    // Estado básico
    currentScreen: 'menu',
    
    // Inicialización
    init() {
        console.log('🎮 UI MINIMAL INICIADA');
        this.setupAllButtons();
        this.showScreen('menu');
    },
    
    // Configurar TODOS los botones
    setupAllButtons() {
        console.log('🔧 Configurando todos los botones...');
        
        // Botones del menú principal
        this.setupButton('btn-play', () => {
            console.log('▶ JUGAR clickeado');
            this.showScreen('lobby');
        });
        
        this.setupButton('btn-options', () => {
            console.log('⚙ OPCIONES clickeado');
            this.showScreen('options');
        });
        
        this.setupButton('btn-stats', () => {
            console.log('📊 ESTADÍSTICAS clickeado');
            this.showScreen('stats');
        });
        
        this.setupButton('btn-achievements', () => {
            console.log('🏆 LOGROS clickeado');
            this.showScreen('achievements');
        });
        
        this.setupButton('btn-survival-menu', () => {
            console.log('☠ SUPERVIVENCIA clickeado');
            alert('Modo Supervivencia (próximamente)');
        });
        
        this.setupButton('btn-collection-menu', () => {
            console.log('📚 COLECCIÓN clickeado');
            alert('Sala de Colección (próximamente)');
        });
        
        this.setupButton('btn-inv-meta-menu', () => {
            console.log('🎒 INVENTARIO META clickeado');
            this.showScreen('inv-meta');
        });
        
        // Botones del lobby
        this.setupButton('btn-new-run', () => {
            console.log('🆕 NUEVA RUN clickeado');
            this.startNewGame();
        });
        
        this.setupButton('btn-back-menu', () => {
            console.log('🏠 VOLVER AL MENÚ clickeado');
            this.showScreen('menu');
        });
        
        this.setupButton('btn-customize', () => {
            console.log('🎨 PERSONALIZAR clickeado');
            this.showScreen('customize');
        });
        
        this.setupButton('btn-armory', () => {
            console.log('🔫 ARMERÍA clickeado');
            this.showScreen('armory');
        });
        
        this.setupButton('btn-options-lobby', () => {
            console.log('⚙ OPCIONES (lobby) clickeado');
            this.showScreen('options');
        });
        
        // Botones de volver
        this.setupButton('btn-options-back', () => {
            console.log('🔙 VOLVER de opciones');
            this.showScreen('lobby');
        });
        
        this.setupButton('btn-stats-back', () => {
            console.log('🔙 VOLVER de estadísticas');
            this.showScreen('lobby');
        });
        
        this.setupButton('btn-ach-back', () => {
            console.log('🔙 VOLVER de logros');
            this.showScreen('lobby');
        });
        
        this.setupButton('btn-inv-back', () => {
            console.log('🔙 VOLVER de inventario');
            this.showScreen('lobby');
        });
        
        this.setupButton('btn-customize-back', () => {
            console.log('🔙 VOLVER de personalizar');
            this.showScreen('lobby');
        });
        
        this.setupButton('btn-armory-back', () => {
            console.log('🔙 VOLVER de armería');
            this.showScreen('lobby');
        });
        
        this.setupButton('btn-perm-back', () => {
            console.log('🔙 VOLVER de tienda');
            this.showScreen('lobby');
        });
        
        // Botones táctiles
        this.setupTouchButton('touchDash', 'dash');
        this.setupTouchButton('touchBasic', 'basic');
        this.setupTouchButton('touchMelee', 'melee');
        this.setupTouchButton('touchLong', 'long');
        this.setupTouchButton('touchBlock', 'block');
        this.setupTouchButton('touchInteract', 'interact');
        
        console.log('✅ Todos los botones configurados');
    },
    
    // Configurar un botón específico
    setupButton(id, handler) {
        const button = document.getElementById(id);
        if (button) {
            button.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                handler();
                
                // Feedback visual
                button.style.transform = 'scale(0.95)';
                setTimeout(() => {
                    button.style.transform = '';
                }, 200);
            });
            
            // Marcar como configurado
            button.style.boxShadow = '0 0 5px #00ff00';
            setTimeout(() => {
                button.style.boxShadow = '';
            }, 3000);
            
            console.log(`✅ Botón configurado: ${id}`);
            return true;
        } else {
            console.log(`⚠ Botón no encontrado: ${id}`);
            return false;
        }
    },
    
    // Configurar botón táctil
    setupTouchButton(id, action) {
        const button = document.getElementById(id);
        if (button) {
            button.addEventListener('touchstart', (e) => {
                e.preventDefault();
                console.log(`📱 ${action.toUpperCase()} táctil`);
                button.style.opacity = '0.7';
            });
            
            button.addEventListener('touchend', (e) => {
                e.preventDefault();
                button.style.opacity = '';
            });
        }
    },
    
    // Mostrar pantalla
    showScreen(screenId) {
        console.log(`🔄 Mostrando pantalla: ${screenId}`);
        this.currentScreen = screenId;
        
        // Ocultar todas las pantallas
        document.querySelectorAll('.overlay').forEach(screen => {
            screen.classList.remove('active');
        });
        
        // Mostrar la pantalla solicitada
        const targetScreen = document.getElementById(`screen-${screenId}`);
        if (targetScreen) {
            targetScreen.classList.add('active');
            console.log(`✅ Pantalla ${screenId} mostrada`);
        } else {
            console.log(`⚠ Pantalla screen-${screenId} no encontrada`);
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
    },
    
    // Iniciar nuevo juego
    startNewGame() {
        console.log('🎮 INICIANDO NUEVO JUEGO');
        
        // Ocultar todas las pantallas
        document.querySelectorAll('.overlay').forEach(screen => {
            screen.classList.remove('active');
        });
        
        // Quitar overlay
        const app = document.getElementById('app');
        if (app) {
            app.classList.remove('overlay-open');
        }
        
        // Mostrar mensaje
        alert('¡Nueva partida iniciada! (Juego simulado)');
        
        // Aquí iría la lógica real del juego
    }
};

// Inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        UIMinimal.init();
    });
} else {
    UIMinimal.init();
}

// Exportar globalmente
window.UI = UIMinimal;
window.showScreen = UIMinimal.showScreen.bind(UIMinimal);
window.startNewGame = UIMinimal.startNewGame.bind(UIMinimal);

console.log('🎮 UI MINIMAL CARGADA Y LISTA');
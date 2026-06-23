const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const flashOverlay = document.getElementById("flash-overlay");

// --- ADAPTATION DYNAMIQUE PC / MOBILE ---
function resizeCanvas() {
    // On donne au canvas une largeur interne relative à la boîte qui le contient
    canvas.width = canvas.clientWidth;
    canvas.height = Math.min(window.innerHeight * 0.4, 250); // S'adapte sans être trop haut
}
window.addEventListener('resize', resizeCanvas);

// --- AUDIO SÉCURISÉ ---
const bgMusic = new Audio("musique_fond.mp3");
bgMusic.loop = true;       
bgMusic.volume = 0.4;      

const startSound = new Audio("bruitage_depart.mp3");
startSound.volume = 0.6;

const gameOverSound = new Audio("bruitage_mort.mp3");
gameOverSound.volume = 0.6;

const jumpSoundBase = new Audio("bruitage_saut.mp3");
jumpSoundBase.volume = 0.3;

function safePlay(audioObj) {
    audioObj.play().catch(() => { /* Bloque l'erreur si fichier absent */ });
}

function playJumpSound() {
    try {
        const clonedSound = jumpSoundBase.cloneNode(true);
        clonedSound.volume = jumpSoundBase.volume;
        clonedSound.play().catch(() => {});
    } catch(e) {}
}

// --- IMAGES ---
const playerImg = new Image();
playerImg.src = "mon-image.png"; 

let imgLoaded = false;
playerImg.onload = () => { imgLoaded = true; };

// --- CONFIGURATION DU JEU ---
const INITIAL_SPEED = 6 ; 
let gameSpeed = INITIAL_SPEED;
let score = 0;
let isGameOver = false;
let firstStart = true; 

const neonColors = ["#00ffff", "#ff00ff", "#ffff00", "#00ff00", "#ff3333"];

// Le joueur (Avatar Grand Format : 75px)
const player = {
    x: 40,
    y: 0, 
    width: 40,       
    height: 40,      
    gravity: 0.8 ,    
    velocity: 0,
    jumpForce: -15,  
    isGrounded: false
};

let obstacles = [];
let spawnTimer = 0;

// Initier la taille dès le départ
resizeCanvas();
player.y = canvas.height - player.height; // Positionne au sol

// --- FONCTION UNIQUE D'ACTION (PC ET MOBILE) ---
function handleAction(e) {
    if (e) e.preventDefault();

    // Démarrage audio
    if (firstStart) {
        safePlay(bgMusic);
        safePlay(startSound);
        firstStart = false;
    }

    // Sauter
    if (player.isGrounded && !isGameOver) {
        player.velocity = player.jumpForce;
        player.isGrounded = false;
        playJumpSound();
    }
    
    // Recommencer
    if (isGameOver) {
        resetGame();
    }
}

// --- ÉCOUTEURS D'ÉVÉNEMENTS CROISÉS ---
// Clavier PC
window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp") {
        handleAction(e);
    }
});

// Clic Souris PC + Toucher Mobile (Couvre 100% des appareils)
window.addEventListener("mousedown", (e) => {
    // Évite de trigger si on clique hors du jeu sur PC
    if (e.target === canvas || e.target.tagName === "BODY") {
        handleAction(e);
    }
});

window.addEventListener("touchstart", (e) => {
    handleAction(e);
}, { passive: false });


// --- RESTART ---
function resetGame() {
    obstacles = [];
    score = 0;
    gameSpeed = INITIAL_SPEED;
    isGameOver = false;
    player.y = canvas.height - player.height;
    player.velocity = 0;
    player.isGrounded = true;
    flashOverlay.classList.remove("flash-animation");
    
    try { startSound.currentTime = 0; } catch(e){}
    safePlay(startSound);
    safePlay(bgMusic);
}

// --- SPAWN OBSTACLES ---
function spawnObstacle() {
    let size = Math.floor(Math.random() * 25) + 20; 
    let randomColor = neonColors[Math.floor(Math.random() * neonColors.length)];
    
    obstacles.push({
        x: canvas.width,
        y: canvas.height - size,
        width: 24,
        height: size,
        color: randomColor
    });
}

// --- BOUCLE PRINCIPALE ---
function update() {
    // Traînée néon rétro
    ctx.fillStyle = "rgba(26, 26, 46, 0.3)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ligne de sol
    ctx.strokeStyle = "#ff00ff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height);
    ctx.lineTo(canvas.width, canvas.height);
    ctx.stroke();

    if (!isGameOver) {
        // Physique
        player.velocity += player.gravity;
        player.y += player.velocity;

        // Détection du sol dynamique (liée à la hauteur du canvas qui peut changer)
        if (player.y >= canvas.height - player.height) {
            player.y = canvas.height - player.height;
            player.velocity = 0;
            player.isGrounded = true;
        }

        // Gestion spawn
        spawnTimer++;
        if (spawnTimer > Math.random() * 40 + 45) {
            spawnObstacle();
            spawnTimer = 0;
        }
    }

    // Dessin du grand avatar (75px)
    if (imgLoaded) {
        ctx.drawImage(playerImg, player.x, player.y, player.width, player.height);
    } else {
        ctx.fillStyle = "#fff";
        ctx.fillRect(player.x, player.y, player.width, player.height);
    }

    // Dessin et logique des obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
        let obs = obstacles[i];
        
        if (!isGameOver) {
            obs.x -= gameSpeed;
        }

        ctx.shadowBlur = 8;
        ctx.shadowColor = obs.color;
        ctx.fillStyle = obs.color;
        ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
        ctx.shadowBlur = 0; 

        // Collision
        if (
            player.x < obs.x + obs.width &&
            player.x + player.width > obs.x &&
            player.y < obs.y + obs.height &&
            player.y + player.height > obs.y
        ) {
            if (!isGameOver) {
                isGameOver = true;
                triggerGameOverEffects(); 
            }
        }

        // Nettoyage et points
        if (obs.x + obs.width < 0) {
            obstacles.splice(i, 1);
            score++;
            gameSpeed += 0.3; 
        }
    }

    // Score réactif
    ctx.fillStyle = "#ffff00";
    ctx.font = "bold 18px 'Courier New'";
    ctx.fillText("SCORE: " + score, canvas.width - 140, 30);

    // Interface Fin de partie
    if (isGameOver) {
        ctx.fillStyle = "#ff0055";
        ctx.font = "bold 32px 'Courier New'";
        ctx.fillText("TES NUUUUULLLLLLLLL", canvas.width / 2 - 85, canvas.height / 2 - 10);
        
        ctx.fillStyle = "#00ffff";
        ctx.font = "bold 14px 'Courier New'";
        ctx.fillText("APPUIE VITE VITE VITE VITEIVET", canvas.width / 2 - 125, canvas.height / 2 + 25);
    }

    requestAnimationFrame(update);
}

function triggerGameOverEffects() {
    flashOverlay.classList.remove("flash-animation");
    void flashOverlay.offsetWidth; 
    flashOverlay.classList.add("flash-animation");

    bgMusic.pause(); 
    try { gameOverSound.currentTime = 0; } catch(e){}
    safePlay(gameOverSound); 
}

// Lancement global
update();
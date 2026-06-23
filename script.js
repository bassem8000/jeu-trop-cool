const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const flashOverlay = document.getElementById("flash-overlay");

// --- ADAPTATION DYNAMIQUE PC / MOBILE ---
function resizeCanvas() {
    canvas.width = canvas.clientWidth; 
    canvas.height = Math.min(window.innerHeight * 0.5, 350); 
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
jumpSoundBase.volume = 0.1;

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

// NOUVEAU : Image de victoire
const victoryImg = new Image();
victoryImg.src = "photo_victoire.png"; 
let victoryImgLoaded = false;
victoryImg.onload = () => { victoryImgLoaded = true; };

// --- CONFIGURATION DU JEU ---
const INITIAL_SPEED = 5; 
let gameSpeed = INITIAL_SPEED;
let score = 0;
let isGameOver = false;
let isVictory = false; // Variable pour bloquer le jeu en mode victoire
let firstStart = true; 
let victoryRotation = 0; // Pour faire tourner la photo

const neonColors = ["#00ffff", "#ff00ff", "#ffff00", "#00ff00", "#ff3333"];

// Le joueur
const player = {
    x: 60,
    y: 0, 
    width: 75,       
    height: 75,      
    gravity: 0.53,    
    velocity: 0,
    jumpForce: -13.5,
    isGrounded: false
};

let obstacles = [];
let spawnTimer = 0;
let confettis = [];

function spawnConfettis() {
    for (let i = 0; i < 55; i++) {
        confettis.push({
            x: canvas.width / 2,
            y: canvas.height / 3,
            size: Math.random() * 6 + 4,
            color: neonColors[Math.floor(Math.random() * neonColors.length)],
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.7) * 12,
            gravity: 0.3,
            rotation: Math.random() * 360,
            rotationSpeed: (Math.random() - 0.5) * 10
        });
    }
}

// Initier la taille dès le départ
resizeCanvas();
player.y = canvas.height - player.height; 

// --- FONCTION UNIQUE D'ACTION ---
function handleAction(e) {
    if (e) e.preventDefault();

    if (firstStart) {
        safePlay(bgMusic);
        safePlay(startSound);
        firstStart = false;
    }

    // On ne peut sauter que si on n'a pas encore gagné ou perdu
    if (player.isGrounded && !isGameOver && !isVictory) {
        player.velocity = player.jumpForce;
        player.isGrounded = false;
        playJumpSound();
    }
    
    // Si on a perdu OU gagné, appuyer réinitialise tout
    if (isGameOver || isVictory) {
        resetGame();
    }
}

// --- ÉCOUTEURS D'ÉVÉNEMENTS ---
window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp") {
        handleAction(e);
    }
});

window.addEventListener("mousedown", (e) => {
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
    confettis = []; 
    score = 0;
    gameSpeed = INITIAL_SPEED;
    isGameOver = false;
    isVictory = false;
    victoryRotation = 0;
    player.y = canvas.height - player.height;
    player.velocity = 0;
    player.isGrounded = true;
    flashOverlay.classList.remove("flash-animation");
    
    try { startSound.currentTime = 0; } catch(e){}
    safePlay(startSound);
    safePlay(bgMusic);
}

function spawnObstacle() {
    let size = Math.floor(Math.random() * 30) + 45; 
    let randomColor = neonColors[Math.floor(Math.random() * neonColors.length)];
    
    obstacles.push({
        x: canvas.width,
        y: canvas.height - size,
        width: 26,
        height: size,
        color: randomColor
    });
}

// --- BOUCLE PRINCIPALE ---
function update() {
    ctx.fillStyle = "rgba(26, 26, 46, 0.3)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ligne de sol
    ctx.strokeStyle = "#ff00ff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height);
    ctx.lineTo(canvas.width, canvas.height);
    ctx.stroke();

    // La physique ne tourne que si le jeu est actif (ni mort, ni gagné)
    if (!isGameOver && !isVictory) {
        player.velocity += player.gravity;
        player.y += player.velocity;

        if (player.y >= canvas.height - player.height) {
            player.y = canvas.height - player.height;
            player.velocity = 0;
            player.isGrounded = true;
        }

        spawnTimer++;
        if (spawnTimer > Math.random() * 50 + 75) { 
            spawnObstacle();
            spawnTimer = 0;
        }
    }

    // Dessin de l'avatar (75px) - Masqué si écran de victoire complet
    if (!isVictory) {
        if (imgLoaded) {
            ctx.drawImage(playerImg, player.x, player.y, player.width, player.height);
        } else {
            ctx.fillStyle = "#fff";
            ctx.fillRect(player.x, player.y, player.width, player.height);
        }
    }

    // Gestion des obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
        let obs = obstacles[i];
        
        if (!isGameOver && !isVictory) {
            obs.x -= gameSpeed;
        }

        // On ne dessine les obstacles que si on n'a pas gagné
        if (!isVictory) {
            ctx.shadowBlur = 8;
            ctx.shadowColor = obs.color;
            ctx.fillStyle = obs.color;
            ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
            ctx.shadowBlur = 0; 
        }

        // Collision
        if (
            player.x < obs.x + obs.width &&
            player.x + player.width > obs.x &&
            player.y < obs.y + obs.height &&
            player.y + player.height > obs.y
        ) {
            if (!isGameOver && !isVictory) {
                isGameOver = true;
                triggerGameOverEffects(); 
            }
        }

        if (obs.x + obs.width < 0) {
            obstacles.splice(i, 1);
            score++;
            gameSpeed += 0.25; 

            // Confettis tous les 20 points
            if (score > 0 && score % 20 === 0 && score < 100) {
                spawnConfettis();
            }

            // CONDITION DE VICTOIRE À 50 POINTS
            if (score >= 50) {
                isVictory = true;
                // Lance une pluie continue de confettis !
                if (confettis.length < 30) spawnConfettis();
            }
        }
    }

    // Pluie continue de confettis en mode victoire
    if (isVictory && confettis.length < 100) {
        spawnConfettis();
    }

    // Dessin des confettis
    for (let i = confettis.length - 1; i >= 0; i--) {
        let c = confettis[i];
        c.vy += c.gravity;
        c.x += c.vx;
        c.y += c.vy;
        c.rotation += c.rotationSpeed;

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation * Math.PI / 180);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size);
        ctx.restore();

        if (c.y > canvas.height + 20) {
            confettis.splice(i, 1);
        }
    }

    // --- AFFICHAGE SELON L'ÉTAT DU JEU ---
    if (isVictory) {
        // 1. Dessiner la photo en plein écran (qui tourne)
        if (victoryImgLoaded) {
            ctx.save();
            // On se place au centre du canvas
            ctx.translate(canvas.width / 2, canvas.height / 2);
            // On applique la rotation
            victoryRotation += 2; // Vitesse de rotation
            ctx.rotate(victoryRotation * Math.PI / 180);
            
            // Calcul d'une taille proportionnelle à la hauteur du jeu (carré géant)
            let imgSize = canvas.height * 0.75; 
            ctx.drawImage(victoryImg, -imgSize / 2, -imgSize / 2, imgSize, imgSize);
            ctx.restore();
        }

        // 2. Afficher ton texte personnalisé d'amour
        ctx.fillStyle = "#fff";
        ctx.font = "bold 24px 'Courier New'";
        ctx.textAlign = "center";
        ctx.shadowBlur = 10;
        ctx.shadowColor = "#ff00ff";
        ctx.fillText("ta gagné ma cherie damour que jaime", canvas.width / 2, 45);
        
        ctx.font = "bold 12px 'Courier New'";
        ctx.fillStyle = "#00ffff";
        ctx.fillText("CLIQUEZ / TOUCHEZ POUR RECOMMENCER", canvas.width / 2, canvas.height - 20);
        ctx.textAlign = "left"; // reset alignment
        ctx.shadowBlur = 0;

    } else if (isGameOver) {
        // Mode Game Over classique
        ctx.fillStyle = "#ff0055";
        ctx.font = "bold 32px 'Courier New'";
        ctx.fillText("TES NUUUUULLLLLLLLL", canvas.width / 2 - 160, canvas.height / 2 - 10);
        ctx.fillStyle = "#00ffff";
        ctx.font = "bold 14px 'Courier New'";
        ctx.fillText("APPUIE VITE VITE VITE VITEIVET", canvas.width / 2 - 135, canvas.height / 2 + 25);
    } else {
        // Affichage standard du score pendant la partie
        ctx.style = "#ff0055";
        ctx.fillStyle = "#ffff00";
        ctx.font = "bold 18px 'Courier New'";
        ctx.fillText("SCORE: " + score + "/50", canvas.width - 160, 30);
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

update();
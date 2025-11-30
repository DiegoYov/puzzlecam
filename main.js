import { PuzzlePiece } from './puzzle.js';

const videoElement = document.getElementById('input_video');
const canvasElement = document.getElementById('output_canvas');
const canvasCtx = canvasElement.getContext('2d');
const fileInput = document.getElementById('imageUpload');

let pieces = [];
let puzzleImage = null;
let rows = 3;
let cols = 3;
let isDragging = false;
let draggedPiece = null;
let cursor = { x: 0, y: 0, state: 'HOVER' }; // state: HOVER or DRAGGING

// MediaPipe Hands setup
const hands = new Hands({
    locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
    }
});

hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
});

hands.onResults(onResults);

// Camera setup
const camera = new Camera(videoElement, {
    onFrame: async () => {
        await hands.send({ image: videoElement });
    },
    width: 1280,
    height: 720
});
camera.start();

// Handle Window Resize
function resizeCanvas() {
    canvasElement.width = window.innerWidth;
    canvasElement.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Handle Image Upload
fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                puzzleImage = img;
                createPuzzle();
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    }
});

function createPuzzle() {
    pieces = [];
    if (!puzzleImage) return;

    // Calculate piece size based on image aspect ratio and canvas size
    // We want the puzzle to fit in the screen, maybe 80% of min dimension
    const maxSize = Math.min(canvasElement.width, canvasElement.height) * 0.8;

    // Scale image to fit in maxSize
    const scale = Math.min(maxSize / puzzleImage.width, maxSize / puzzleImage.height);
    const puzzleWidth = puzzleImage.width * scale;
    const puzzleHeight = puzzleImage.height * scale;

    // Center the puzzle target area
    const startX = (canvasElement.width - puzzleWidth) / 2;
    const startY = (canvasElement.height - puzzleHeight) / 2;

    const pieceW = puzzleWidth / cols;
    const pieceH = puzzleHeight / rows;
    const imgPieceW = puzzleImage.width / cols;
    const imgPieceH = puzzleImage.height / rows;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const targetX = startX + c * pieceW;
            const targetY = startY + r * pieceH;

            const piece = new PuzzlePiece(
                `${r}-${c}`,
                puzzleImage,
                c * imgPieceW, r * imgPieceH, imgPieceW, imgPieceH, // Source
                targetX, targetY, // Target
                pieceW, pieceH, // Dimensions
                canvasElement.width, canvasElement.height // Canvas bounds for random pos
            );
            pieces.push(piece);
        }
    }
}

function onResults(results) {
    // Clear canvas
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

    // Draw Video Background
    // We draw the video image. Since canvas is mirrored via CSS, we draw normal here.
    canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);

    // Draw Grid Guide (Semi-transparent)
    if (pieces.length > 0) {
        drawGridGuide();
    }

    // Draw Pieces
    // Draw non-dragged pieces first
    pieces.forEach(piece => {
        if (piece !== draggedPiece) piece.draw(canvasCtx);
    });
    // Draw dragged piece last (on top)
    if (draggedPiece) {
        draggedPiece.draw(canvasCtx);
    }

    // Handle Hand Landmarks
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0];
        processGestures(landmarks);
        drawCursor();
    }

    canvasCtx.restore();
}

function drawGridGuide() {
    canvasCtx.save();
    canvasCtx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    canvasCtx.lineWidth = 2;
    canvasCtx.setLineDash([5, 5]);

    // We can infer grid from pieces[0] target info or recalculate
    // Let's just iterate pieces and draw their target rects
    pieces.forEach(p => {
        canvasCtx.strokeRect(p.targetX, p.targetY, p.w, p.h);
    });
    canvasCtx.restore();
}

function processGestures(landmarks) {
    const indexTip = landmarks[8];
    const thumbTip = landmarks[4];

    // Map coordinates to canvas
    const x = indexTip.x * canvasElement.width;
    const y = indexTip.y * canvasElement.height;

    // Update cursor position
    cursor.x = x;
    cursor.y = y;

    // Calculate Pinch Distance
    // We need to map thumb coords too
    const thumbX = thumbTip.x * canvasElement.width;
    const thumbY = thumbTip.y * canvasElement.height;

    const distance = Math.hypot(x - thumbX, y - thumbY);

    // Thresholds
    const PINCH_THRESHOLD = 30; // px

    if (distance < PINCH_THRESHOLD) {
        cursor.state = 'IS_DRAGGING';
        handleDrag(x, y);
    } else {
        cursor.state = 'HOVER';
        handleRelease();
    }
}

function handleDrag(mx, my) {
    if (!isDragging) {
        // Try to pick up a piece
        // Iterate in reverse to pick top-most
        for (let i = pieces.length - 1; i >= 0; i--) {
            const p = pieces[i];
            if (p.isLocked) continue; // Cannot move locked pieces

            if (p.isHover(mx, my)) {
                isDragging = true;
                draggedPiece = p;
                p.isDragging = true;

                // Bring to front (move to end of array)
                pieces.splice(i, 1);
                pieces.push(p);

                // Calculate offset
                p.offsetX = mx - p.x;
                p.offsetY = my - p.y;
                break;
            }
        }
    } else if (draggedPiece) {
        // Move piece
        draggedPiece.x = mx - draggedPiece.offsetX;
        draggedPiece.y = my - draggedPiece.offsetY;
    }
}

function handleRelease() {
    if (isDragging && draggedPiece) {
        draggedPiece.isDragging = false;
        draggedPiece.checkSnap();
        draggedPiece = null;
        isDragging = false;
    }
}

function drawCursor() {
    canvasCtx.beginPath();
    canvasCtx.arc(cursor.x, cursor.y, 10, 0, 2 * Math.PI);
    canvasCtx.fillStyle = cursor.state === 'IS_DRAGGING' ? '#00ff00' : '#ffffff';
    canvasCtx.fill();
    canvasCtx.strokeStyle = 'black';
    canvasCtx.lineWidth = 2;
    canvasCtx.stroke();
}

export class PuzzlePiece {
    constructor(id, img, sX, sY, sW, sH, targetX, targetY, w, h, canvasWidth, canvasHeight) {
        this.id = id;
        this.img = img;
        
        // Source (crop) coordinates from the original image
        this.sX = sX;
        this.sY = sY;
        this.sW = sW;
        this.sH = sH;
        
        // Target coordinates (where it should end up)
        this.targetX = targetX;
        this.targetY = targetY;
        
        // Dimensions
        this.w = w;
        this.h = h;
        
        // Initial random position within canvas bounds
        // Ensure it's fully visible
        this.x = Math.random() * (canvasWidth - w);
        this.y = Math.random() * (canvasHeight - h);
        
        this.isLocked = false;
        this.isDragging = false;
        
        // Offset for smooth dragging
        this.offsetX = 0;
        this.offsetY = 0;
    }

    draw(ctx) {
        ctx.save();
        
        // Visual feedback for dragging
        if (this.isDragging) {
            ctx.shadowColor = 'rgba(0,0,0,0.5)';
            ctx.shadowBlur = 15;
            ctx.shadowOffsetX = 5;
            ctx.shadowOffsetY = 5;
            ctx.globalAlpha = 0.9;
        } else if (this.isLocked) {
            ctx.globalAlpha = 1.0;
        } else {
            ctx.globalAlpha = 0.85; // Slightly transparent to see video behind
        }
        
        // Draw the image part
        ctx.drawImage(this.img, this.sX, this.sY, this.sW, this.sH, this.x, this.y, this.w, this.h);
        
        // Border
        if (this.isLocked) {
            ctx.strokeStyle = '#00ff00'; // Green when locked
            ctx.lineWidth = 2;
        } else {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
        }
        ctx.strokeRect(this.x, this.y, this.w, this.h);
        
        ctx.restore();
    }

    isHover(mx, my) {
        return mx >= this.x && mx <= this.x + this.w && my >= this.y && my <= this.y + this.h;
    }

    // Check if piece is close enough to target to snap
    checkSnap(threshold = 50) {
        if (this.isLocked) return true;
        
        const dist = Math.hypot(this.x - this.targetX, this.y - this.targetY);
        if (dist < threshold) {
            this.x = this.targetX;
            this.y = this.targetY;
            this.isLocked = true;
            return true;
        }
        return false;
    }
}

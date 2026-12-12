export default class Movement {
    constructor(tileX, tileY) {
        this.tileX = tileX;
        this.tileY = tileY;

        // Movement variables
        this.path = [];
        this.isMoving = false;
        this.pendingAction = null;
    }

    // Receive a path calculated by A*
    setPath(path) {
        this.path = path.slice(1);
        this.isMoving = this.path.length > 0;
    }

    // Move to the next tile in the path
    moveOneStep() {
        if (this.path.length === 0) {
            this.isMoving = false;
            return;
        }

        const nextTile = this.path.shift();

        this.tileX = nextTile.x;
        this.tileY = nextTile.y;
        if (this.path.length === 0) {
            this.isMoving = false;
        }
    }
}

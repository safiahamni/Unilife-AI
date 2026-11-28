
export default class AStar {
    constructor(campus) {
        this.campus = campus;
    }

    // Manhattan distance heuristic
    heuristic(a, b) {
        return Math.abs(a.x - b.x) +
               Math.abs(a.y - b.y);
    }

    // Convert coordinates into a unique key
    getKey(node) {
        return `${node.x},${node.y}`;
    }

    // Find valid neighboring tiles
    getNeighbors(node) {
        const directions = [
            { x: 0, y: -1 },
            { x: 0, y: 1 },
            { x: -1, y: 0 },
            { x: 1, y: 0 }
        ];

        return directions
            .map(direction => ({
                x: node.x + direction.x,
                y: node.y + direction.y
            }))
            .filter(neighbor =>
                this.campus.isWalkable(
                    neighbor.x,
                    neighbor.y
                )
            );
    }

    findPath(start, goal) {
        if (
            !this.campus.isWalkable(start.x, start.y) ||
            !this.campus.isWalkable(goal.x, goal.y)
        ) {
            return [];
        }

        const openList = [];
        const closedSet = new Set();

        const startNode = {
            x: start.x,
            y: start.y,
            g: 0,
            h: this.heuristic(start, goal),
            parent: null
        };

        startNode.f = startNode.g + startNode.h;
        openList.push(startNode);

        while (openList.length > 0) {
            // Select node with lowest f-cost
            openList.sort((a, b) => a.f - b.f);

            const current = openList.shift();

            // Goal reached
            if (
                current.x === goal.x &&
                current.y === goal.y
            ) {
                return this.reconstructPath(current);
            }

            closedSet.add(this.getKey(current));

            const neighbors = this.getNeighbors(current);

            for (const neighbor of neighbors) {
                const key = this.getKey(neighbor);

                if (closedSet.has(key)) {
                    continue;
                }

                const tentativeG = current.g + 1;

                const existingNode = openList.find(
                    node =>
                        node.x === neighbor.x &&
                        node.y === neighbor.y
                );

                if (
                    !existingNode ||
                    tentativeG < existingNode.g
                ) {
                    const h = this.heuristic(
                        neighbor, goal
                    );

                    if (existingNode) {
                        existingNode.g = tentativeG;
                        existingNode.f = tentativeG + h;
                        existingNode.parent = current;
                    } else {
                        openList.push({
                            x: neighbor.x,
                            y: neighbor.y,
                            g: tentativeG,
                            h: h,
                            f: tentativeG + h,
                            parent: current
                        });
                    }
                }
            }
        }

        // No available path
        return [];
    }

    reconstructPath(node) {
        const path = [];

        while (node !== null) {
            path.push({
                x: node.x,
                y: node.y
            });

            node = node.parent;
        }

        return path.reverse();
    }
}

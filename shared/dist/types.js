export const ENGINE_VERSION = '1.0.0';
export const PLAYER_COLORS = ['red', 'green', 'yellow', 'blue'];
export const DEFAULT_CLASSIC_RULES = {
    tokensPerPlayer: 4,
    rollToLeaveHome: 6,
    extraTurnOnSix: true,
    extraTurnOnCapture: true,
    extraTurnOnFinish: false,
    forfeitOnThreeSixes: true,
    exactFinishRequired: true,
    allowBlocks: false,
    autoMoveSingle: true,
};
export class EngineError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.name = 'EngineError';
        this.code = code;
    }
}
//# sourceMappingURL=types.js.map
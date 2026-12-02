// ================= 调试开关与静态配置 =================
// 发布正式版改为 false；电脑端或需要跳关测试时改为 true（按键盘 ~ 可展开/收起）
const ENABLE_DEBUG = false;

// 4 档难度配置：列数、行数、图案种类数
const DIFFICULTIES = [
  { roman: 'I',   name: '初级', cols: 12, rows: 7,  types: 21 },
  { roman: 'II',  name: '中级', cols: 14, rows: 8,  types: 28 },
  { roman: 'III', name: '高级', cols: 16, rows: 9,  types: 36 },
  { roman: 'IV',  name: '特高', cols: 18, rows: 10, types: 42 }
];

// 4 套方块图集配置（pixel: true 表示像素风，关闭抗锯齿以保持锐利）
const THEMES = {
  pokemon:    { name: '神奇宝贝', file: 'assets/pokemon.png',    cols: 7, rows: 6, previewIdx: 0, pixel: false },
  jp:         { name: '极品图案', file: 'assets/jp.png',         cols: 7, rows: 6, previewIdx: 0, pixel: false },
  pokemon_hd: { name: '高清宝贝', file: 'assets/pokemon_hd.png', cols: 7, rows: 6, previewIdx: 0 },
  fruit:      { name: '新鲜果蔬', file: 'assets/fruit.png',      cols: 7, rows: 6, previewIdx: 0 }
};
const THEME_ORDER = ['pokemon', 'jp', 'pokemon_hd', 'fruit'];

// 经典模式 11 关（第 0~10 关）对应的消除后滑动规则
const LEVEL_MODES = [
  '不变化', '向下', '向左', '上下分离', '左右分离',
  '上下集中', '左右集中', '上左下右', '左下右上', '向外扩散', '向内集中'
];

// 经典模式 4 档时间限制（秒，0 表示不限时）
const CLASSIC_TIME_OPTS = [360, 480, 600, 0];

// 无限模式 4 档时间参数：初始秒数、最低保底秒数、每关递减步长
const INF_TIME_CONFIGS = [
  { start: 95,  min: 60,  step: 3 },
  { start: 125, min: 80,  step: 3 },
  { start: 155, min: 100, step: 3 },
  { start: 0,   min: 0,   step: 0 }
];

// 无限模式 8 种棋盘阵型名称
const INF_FORMATIONS = [
  { name: '满盘方阵' },
  { name: '回字迷宫' },
  { name: '左右双岛' },
  { name: '上下双层' },
  { name: '八角阵型' },
  { name: '沙漏阵型' },
  { name: '十字通途' },
  { name: '双窗格局' }
];

// 5 大技能顺序、名称与次数耗尽后的积分购买价格
const SKILL_KEYS = ['undo', 'eye', 'shuffle', 'match', 'bomb'];
const SKILL_META = {
  undo:    { name: '时光倒流', price: 80 },
  eye:     { name: '透视之眼', price: 150 },
  shuffle: { name: '妙手洗牌', price: 250 },
  match:   { name: '神奇魔棒', price: 400 },
  bomb:    { name: '幸运炸弹', price: 650 }
};

// 根据难度与关卡生成方块立体底色与阴影配色（HSL 随关卡渐变）
function getTilePalette(dIdx, lv) {
  const palettes = [
    { baseH: 48,  stepH: 2.2, faceS: 72, faceL: 94, shadS: 68, shadL: 45 },
    { baseH: 132, stepH: 2.5, faceS: 52, faceL: 92, shadS: 54, shadL: 36 },
    { baseH: 202, stepH: 2.5, faceS: 62, faceL: 92, shadS: 60, shadL: 40 },
    { baseH: 282, stepH: 2.5, faceS: 50, faceL: 92, shadS: 48, shadL: 38 }
  ];
  const p = palettes[dIdx] || palettes[0];
  const hFace = Math.round((p.baseH + lv * p.stepH) % 360);
  const hShad = Math.round((hFace - 6 + 360) % 360);
  const faceL = Math.max(88, p.faceL - (lv % 12) * 0.4);
  return {
    face:       `hsl(${hFace}, ${p.faceS}%, ${faceL}%)`,
    shadow:     `hsl(${hShad}, ${p.shadS}%, ${p.shadL}%)`,
    shadowEdge: `hsl(${hShad}, ${p.shadS}%, 22%)`
  };
}

// ================= 全局运行时状态变量 =================
// 标题设置项
let gameMode = 'classic';
let diffIdx = 0;
let currentTheme = 'pokemon';
let timeOptionIdx = 0;
let bgmEnabled = true;
let sfxEnabled = true;
let cursorStyle = 0;

// 局内进度与状态
let inGame = false;
let level = 0;
let currentShiftMode = 0;
let currentFormationIdx = 0;
let score = 0;
let maxTime = 360;
let timeLeft = 360;
let paused = false;
let gameOver = false;

// 技能与连击
let skills = { eye: 3, shuffle: 2, undo: 0, match: 0, bomb: 0 };
let skillCap = 3;
let bombMode = false;
let activeSkillAnim = null;

let combo = 0;
let lastMatchTime = 0;
let maxLevelCombo = 0;

// 棋盘矩阵与动画队列
let cols = 12, rows = 7;
let grid = [];        // 0=空位，1..42=普通方块图案ID，999=障碍石块
let specialGrid = []; // 0=普通，1=金色3倍牌，2=神秘礼盒，3=障碍石块
let undoStack = [];
let selected = null;
let hintPair = null;
let linkPath = null;
let linkAnimating = false;
let pendingTileClick = null;
let shiftAnimToken = 0;
let activeShiftTiles = null;
let activeShiftEase = 1;
let lastTick = performance.now();

let introLock = false;
let introStartT = 0;
let hoverTile = { r: -1, c: -1 };

let particles = [];
let floatingTexts = [];

// 已加载的方块图集缓存
const themeImgs = {};

// 核心画布与 HUD 元素引用（因 script 放在 body 末尾，此时 DOM 已就绪）
const stageWrap = document.getElementById('stage-wrap');
const boardStage = document.getElementById('board-stage');
const bgCanvasEl = document.getElementById('board-bg');
const bgCtx = bgCanvasEl.getContext('2d');
const fxCanvasEl = document.getElementById('board-fx');
const fxCtx = fxCanvasEl.getContext('2d');
const timerBarEl = document.getElementById('timer-bar');

// 棋盘当前格子像素尺寸与边距偏移
let tileW = 70, tileH = 74, offsetX = 44, offsetY = 46;
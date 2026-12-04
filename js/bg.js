// ================= 棋盘背景生成与缓存（精绘十二宫星座星图版） =================
const bgCanvas = document.createElement('canvas');
const scaledBgCanvas = document.createElement('canvas');
let scaledBgKey = '';
let currentBgLevel = 0;
let currentBgSceneIdx = 0;
let lastInfBgIdx = -1;
let hasCustomBgImage = false;

// 严格锁定双模式配色，并让“星座形象颜色”与“星图连线颜色”形成鲜明对比
const BG_ZODIAC_PALETTES = {
  classic: {
    skyTop: '#03120c',
    skyMid: '#0a2b1e',
    skyHor: '#165239',
    hillFar: '#10402d',
    hillMid: '#08281b',
    hillNear: '#03110b',
    waterTop: '#092d1f',
    waterBot: '#020d08',
    starRGB: '236, 255, 245',     // 星点：清冷银白星光
    starLineRGB: '205, 255, 232', // 星座连线：银白薄荷光（高亮细线）
    figFillRGB: '40, 186, 132',   // 星座形象填充：翡翠玉绿
    figLineRGB: '232, 206, 114',  // 星座形象描边与内细节：香槟淡金（与连线强烈区分）
    glowRGB: '72, 212, 148',      // 星云柔光
    warmRGB: '248, 234, 160'      // 建筑微光点缀
  },
  infinite: {
    skyTop: '#03101f',
    skyMid: '#0a2a47',
    skyHor: '#17527e',
    hillFar: '#103e63',
    hillMid: '#08253d',
    hillNear: '#020d17',
    waterTop: '#092944',
    waterBot: '#020b14',
    starRGB: '238, 250, 255',     // 星点：冰川冷白
    starLineRGB: '200, 242, 255', // 星座连线：冰川亮白光
    figFillRGB: '48, 132, 224',   // 星座形象填充：深海宝蓝
    figLineRGB: '154, 178, 255',  // 星座形象描边与内细节：暮光紫蓝（与冰白连线强烈区分）
    glowRGB: '68, 198, 242',      // 深海星云柔光
    warmRGB: '186, 248, 255'      // 港湾与城市微光
  }
};

// 十二宫星座真实星官坐标与连线（与精细形象坐标对齐）
// stars: [x, y, 星等(1=主亮星, 2=亮星, 3=普通星)]
const ZODIAC_DATA = [
  {
    name: '白羊座', // 0: Aries
    stars: [[-0.52, 0.02, 2], [-0.14, -0.14, 1], [0.22, -0.22, 1], [0.46, -0.04, 2], [0.58, 0.16, 3]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]]
  },
  {
    name: '金牛座', // 1: Taurus (毕宿五V字牛首 + 弯月双角 + 昴星团)
    stars: [
      [-0.08, 0.04, 2], [0.10, -0.06, 2], [0.24, -0.14, 1], [0.56, -0.44, 1],
      [0.14, 0.12, 2], [0.34, 0.08, 2], [0.64, -0.06, 2],
      [-0.44, -0.02, 2], [-0.54, 0.36, 3], [-0.26, -0.32, 2]
    ],
    edges: [[7, 0], [0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 6], [7, 8]]
  },
  {
    name: '双子座', // 2: Gemini (北河二、北河三)
    stars: [
      [-0.28, -0.52, 1], [0.26, -0.48, 1], [-0.28, -0.24, 2], [0.24, -0.20, 2],
      [-0.48, -0.10, 3], [0.00, -0.12, 3], [0.48, -0.08, 3],
      [-0.34, 0.18, 2], [-0.16, 0.44, 2], [0.16, 0.20, 2], [0.38, 0.44, 2]
    ],
    edges: [[0, 2], [1, 3], [2, 5], [3, 5], [2, 4], [3, 6], [2, 7], [7, 8], [3, 9], [9, 10]]
  },
  {
    name: '巨蟹座', // 3: Cancer (蟹壳 + 双螯 + 蟹足)
    stars: [
      [0.0, 0.02, 2], [0.0, -0.18, 2], [-0.22, -0.34, 1], [0.22, -0.34, 1],
      [-0.30, 0.26, 2], [0.30, 0.26, 2], [-0.52, 0.12, 3], [0.52, 0.12, 3]
    ],
    edges: [[0, 1], [1, 2], [1, 3], [0, 4], [0, 5], [4, 6], [5, 7]]
  },
  {
    name: '狮子座', // 4: Leo (镰刀狮首 + 轩辕十四 + 五帝座一)
    stars: [
      [-0.36, -0.46, 2], [-0.50, -0.32, 2], [-0.46, -0.12, 2], [-0.26, -0.08, 2],
      [-0.28, 0.10, 2], [-0.22, 0.30, 1], [0.26, -0.06, 2], [0.28, 0.24, 2], [0.58, 0.02, 1]
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [3, 6], [6, 8], [8, 7], [7, 5]]
  },
  {
    name: '处女座', // 5: Virgo (翼女与角宿一)
    stars: [
      [0.0, -0.48, 2], [-0.14, -0.22, 2], [0.14, -0.20, 2], [-0.02, 0.04, 2],
      [-0.46, -0.28, 2], [0.46, -0.24, 2], [0.32, 0.22, 1], [0.12, 0.44, 2], [-0.20, 0.42, 3]
    ],
    edges: [[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [2, 5], [2, 6], [3, 7], [3, 8]]
  },
  {
    name: '天秤座', // 6: Libra
    stars: [
      [0.0, -0.48, 1], [-0.42, -0.18, 1], [0.42, -0.18, 2],
      [-0.42, 0.22, 2], [0.42, 0.22, 2], [0.0, 0.44, 3]
    ],
    edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [0, 5]]
  },
  {
    name: '天蝎座', // 7: Scorpio (三叉螯 + 心宿二 + 毒刺蝎尾)
    stars: [
      [-0.58, -0.36, 2], [-0.66, -0.12, 1], [-0.52, 0.14, 2], [-0.30, -0.12, 2],
      [-0.08, -0.02, 1], [0.10, 0.14, 2], [0.18, 0.36, 2], [0.38, 0.46, 2],
      [0.56, 0.34, 2], [0.58, 0.10, 1], [0.44, -0.02, 2]
    ],
    edges: [[0, 3], [1, 3], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10]]
  },
  {
    name: '射手座', // 8: Sagittarius (人马弓箭与茶壶星官)
    stars: [
      [-0.04, -0.42, 2], [-0.02, -0.16, 2], [-0.38, -0.06, 2], [-0.14, 0.12, 1],
      [0.24, 0.08, 1], [0.38, -0.26, 2], [0.64, -0.24, 1], [0.38, 0.24, 2],
      [-0.46, 0.36, 2], [0.12, 0.40, 3]
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 1], [1, 5], [5, 4], [4, 3], [5, 6], [4, 6], [4, 7], [3, 8], [3, 9]]
  },
  {
    name: '摩羯座', // 9: Capricorn (羊首鱼尾三角船)
    stars: [
      [-0.48, -0.24, 1], [-0.22, -0.42, 2], [0.06, -0.12, 2], [0.56, -0.26, 1],
      [0.40, 0.06, 2], [0.10, 0.28, 2], [-0.24, 0.22, 2], [-0.42, 0.02, 3]
    ],
    edges: [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0]]
  },
  {
    name: '水瓶座', // 10: Aquarius (宝瓶与倾泻星流)
    stars: [
      [-0.42, -0.34, 1], [-0.14, -0.28, 1], [-0.02, -0.18, 2], [-0.18, -0.08, 2],
      [0.18, -0.04, 2], [0.12, 0.14, 2], [0.34, 0.22, 2], [0.24, 0.42, 1], [0.52, 0.44, 2]
    ],
    edges: [[0, 1], [1, 2], [2, 3], [1, 3], [2, 4], [4, 5], [5, 6], [6, 7], [6, 8]]
  },
  {
    name: '双鱼座', // 11: Pisces (外屏七V结连双鱼)
    stars: [
      [0.02, 0.44, 1], [-0.20, 0.16, 2], [-0.40, -0.08, 2], [-0.56, -0.22, 2],
      [-0.42, -0.34, 2], [-0.28, -0.20, 3], [0.22, 0.14, 2], [0.38, -0.14, 2],
      [0.54, -0.30, 1], [0.40, -0.44, 2], [0.26, -0.26, 3]
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2], [0, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 7]]
  }
];

function bgRand(n, lv) {
  const s = Math.sin(n * 127.1 + lv * 31.7) * 43758.5453;
  return s - Math.floor(s);
}

// 兼容全平台的安全椭圆辅助函数
function traceSafeEllipse(g, cx, cy, rx, ry, rot = 0) {
  g.save();
  g.translate(cx, cy);
  if (rot) g.rotate(rot);
  g.scale(rx, ry);
  g.beginPath();
  g.arc(0, 0, 1, 0, Math.PI * 2);
  g.restore();
}

// 绘制精细十二宫星座形象（独立色彩：柔和半透明填充 + 鲜明对比描边 + 内部结构刻画）
function drawZodiacFigure(g, idx, cx, cy, s, pal) {
  g.save();
  g.translate(cx, cy);
  g.lineJoin = 'round';
  g.lineCap = 'round';

  const fillCol = `rgba(${pal.figFillRGB}, 0.20)`;
  const fillDeep = `rgba(${pal.figFillRGB}, 0.30)`;
  const strokeCol = `rgba(${pal.figLineRGB}, 0.50)`;
  const detailCol = `rgba(${pal.figLineRGB}, 0.28)`;
  const lwMain = Math.max(1.8, s * 0.012);
  const lwSub = Math.max(1.1, s * 0.007);

  g.fillStyle = fillCol;
  g.strokeStyle = strokeCol;
  g.lineWidth = lwMain;

  switch (idx) {
    case 0: {
      // 白羊座：昂首腾跃的公羊（含口鼻、耳朵、四肢踢踏、双圈螺旋纹羊角）
      g.beginPath();
      g.moveTo(-0.52 * s, 0.06 * s); // 尾根
      g.quadraticCurveTo(-0.34 * s, -0.18 * s, 0.02 * s, -0.18 * s); // 脊背
      g.quadraticCurveTo(0.24 * s, -0.22 * s, 0.36 * s, -0.26 * s); // 颈部
      g.quadraticCurveTo(0.52 * s, -0.26 * s, 0.62 * s, -0.06 * s); // 鼻梁
      g.lineTo(0.56 * s, 0.04 * s); // 下颌
      g.quadraticCurveTo(0.42 * s, 0.02 * s, 0.34 * s, 0.14 * s); // 胸膛
      // 右前腿抬起
      g.lineTo(0.50 * s, 0.28 * s); g.lineTo(0.38 * s, 0.40 * s); g.lineTo(0.32 * s, 0.36 * s);
      g.lineTo(0.40 * s, 0.26 * s); g.lineTo(0.24 * s, 0.16 * s);
      // 左前腿曲蹲
      g.lineTo(0.18 * s, 0.38 * s); g.lineTo(0.10 * s, 0.38 * s); g.lineTo(0.14 * s, 0.16 * s);
      // 腹部与后腿伸展
      g.quadraticCurveTo(-0.10 * s, 0.16 * s, -0.30 * s, 0.14 * s);
      g.lineTo(-0.58 * s, 0.36 * s); g.lineTo(-0.64 * s, 0.30 * s); g.lineTo(-0.42 * s, 0.08 * s);
      g.lineTo(-0.56 * s, 0.12 * s); // 蓬松短尾
      g.closePath();
      g.fill(); g.stroke();

      // 立体螺旋大羊角 + 内部纹理
      g.fillStyle = fillDeep;
      g.beginPath();
      g.arc(0.28 * s, -0.16 * s, 0.19 * s, Math.PI * 0.72, Math.PI * 2.28);
      g.arc(0.28 * s, -0.16 * s, 0.10 * s, Math.PI * 2.28, Math.PI * 0.72, true);
      g.closePath();
      g.fill(); g.stroke();

      // 耳朵、眼与角节纹理
      g.strokeStyle = detailCol; g.lineWidth = lwSub;
      g.beginPath();
      g.moveTo(0.34 * s, -0.22 * s); g.lineTo(0.20 * s, -0.28 * s);
      g.arc(0.48 * s, -0.14 * s, 0.015 * s, 0, Math.PI * 2);
      g.stroke();
      break;
    }

    case 1: {
      // 金牛座：低首冲锋的蛮牛（壮硕肩峰、甩尾、前蹄刨地、弯月双角）
      g.beginPath();
      g.moveTo(-0.52 * s, -0.06 * s); // 臀背
      g.quadraticCurveTo(-0.22 * s, -0.16 * s, -0.04 * s, -0.24 * s); // 隆起肩峰
      g.quadraticCurveTo(0.14 * s, -0.22 * s, 0.24 * s, -0.08 * s); // 额头
      g.lineTo(0.36 * s, 0.12 * s); // 鼻梁
      g.quadraticCurveTo(0.32 * s, 0.22 * s, 0.22 * s, 0.20 * s); // 嘴鼻
      g.lineTo(0.14 * s, 0.16 * s); // 垂肉
      // 蹬地前腿
      g.lineTo(0.26 * s, 0.42 * s); g.lineTo(0.18 * s, 0.44 * s); g.lineTo(0.06 * s, 0.22 * s);
      g.lineTo(-0.04 * s, 0.42 * s); g.lineTo(-0.12 * s, 0.40 * s); g.lineTo(-0.06 * s, 0.18 * s);
      // 腹部与后腿
      g.quadraticCurveTo(-0.26 * s, 0.18 * s, -0.38 * s, 0.14 * s);
      g.lineTo(-0.54 * s, 0.40 * s); g.lineTo(-0.62 * s, 0.38 * s); g.lineTo(-0.50 * s, 0.08 * s);
      g.closePath();
      g.fill(); g.stroke();

      // 一对粗壮弯月牛角
      g.fillStyle = fillDeep;
      g.beginPath();
      g.moveTo(0.16 * s, -0.14 * s);
      g.quadraticCurveTo(0.32 * s, -0.44 * s, 0.60 * s, -0.46 * s);
      g.quadraticCurveTo(0.38 * s, -0.30 * s, 0.24 * s, -0.08 * s);
      g.closePath(); g.fill(); g.stroke();

      g.beginPath();
      g.moveTo(0.24 * s, -0.04 * s);
      g.quadraticCurveTo(0.46 * s, -0.16 * s, 0.66 * s, -0.06 * s);
      g.quadraticCurveTo(0.46 * s, 0.02 * s, 0.26 * s, 0.06 * s);
      g.closePath(); g.fill(); g.stroke();

      // 甩起的牛尾与肩肌线
      g.strokeStyle = strokeCol;
      g.beginPath();
      g.moveTo(-0.52 * s, -0.04 * s);
      g.quadraticCurveTo(-0.70 * s, -0.16 * s, -0.64 * s, 0.12 * s);
      g.stroke();
      g.strokeStyle = detailCol; g.lineWidth = lwSub;
      g.beginPath();
      g.moveTo(0.04 * s, -0.12 * s); g.quadraticCurveTo(-0.02 * s, 0.06 * s, 0.06 * s, 0.16 * s);
      g.stroke();
      break;
    }

    case 2: {
      // 双子座：并肩而立、牵手、披风飘扬的孪生兄弟
      [[-0.28, -0.52, -1], [0.26, -0.48, 1]].forEach(([hx, hy, dir]) => {
        // 头部与发冠轮廓
        g.fillStyle = fillDeep;
        g.beginPath(); g.arc(hx * s, hy * s, 0.075 * s, 0, Math.PI * 2); g.fill(); g.stroke();
        // 飘逸披风
        g.fillStyle = fillCol;
        g.beginPath();
        g.moveTo((hx - dir * 0.06) * s, (hy + 0.10) * s);
        g.quadraticCurveTo((hx + dir * 0.26) * s, (hy + 0.22) * s, (hx + dir * 0.24) * s, (hy + 0.62) * s);
        g.lineTo((hx + dir * 0.04) * s, (hy + 0.46) * s);
        g.closePath(); g.fill(); g.stroke();

        // 躯干与迈步双腿
        g.beginPath();
        g.moveTo((hx - 0.10) * s, (hy + 0.12) * s);
        g.lineTo((hx + 0.10) * s, (hy + 0.12) * s);
        g.lineTo((hx + 0.12) * s, (hy + 0.46) * s);
        g.lineTo((hx + 0.16) * s, (hy + 0.92) * s);
        g.lineTo((hx + 0.07) * s, (hy + 0.92) * s);
        g.lineTo(hx * s, (hy + 0.56) * s);
        g.lineTo((hx - 0.08) * s, (hy + 0.92) * s);
        g.lineTo((hx - 0.17) * s, (hy + 0.92) * s);
        g.lineTo((hx - 0.12) * s, (hy + 0.46) * s);
        g.closePath(); g.fill(); g.stroke();

        // 外侧举臂
        g.beginPath();
        g.moveTo((hx + dir * 0.10) * s, (hy + 0.15) * s);
        g.lineTo((hx + dir * 0.25) * s, (hy + 0.36) * s);
        g.stroke();
      });
      // 彼此相牵的手臂
      g.beginPath();
      g.moveTo(-0.18 * s, -0.36 * s);
      g.quadraticCurveTo(0, -0.10 * s, 0.16 * s, -0.32 * s);
      g.stroke();
      break;
    }

    case 3: {
      // 巨蟹座：锯齿状背甲 + 眼柄 + 张开的双巨螯 + 6条关节蟹腿
      // 蟹壳主体
      traceSafeEllipse(g, 0, 0.04 * s, 0.26 * s, 0.20 * s);
      g.fill(); g.stroke();
      // 壳背花纹
      g.strokeStyle = detailCol; g.lineWidth = lwSub;
      traceSafeEllipse(g, 0, 0.04 * s, 0.16 * s, 0.11 * s);
      g.stroke();
      g.beginPath();
      g.moveTo(-0.08 * s, -0.14 * s); g.lineTo(-0.08 * s, -0.20 * s);
      g.moveTo(0.08 * s, -0.14 * s); g.lineTo(0.08 * s, -0.20 * s);
      g.stroke();

      g.strokeStyle = strokeCol; g.lineWidth = lwMain;
      [-1, 1].forEach((dir) => {
        // 大钳子手臂与张开的钳指
        g.fillStyle = fillDeep;
        g.beginPath();
        g.moveTo(dir * 0.16 * s, -0.10 * s);
        g.quadraticCurveTo(dir * 0.38 * s, -0.20 * s, dir * 0.34 * s, -0.38 * s);
        g.lineTo(dir * 0.20 * s, -0.48 * s);
        g.quadraticCurveTo(dir * 0.12 * s, -0.34 * s, dir * 0.22 * s, -0.28 * s);
        g.quadraticCurveTo(dir * 0.18 * s, -0.40 * s, dir * 0.34 * s, -0.46 * s);
        g.quadraticCurveTo(dir * 0.44 * s, -0.26 * s, dir * 0.22 * s, -0.06 * s);
        g.closePath(); g.fill(); g.stroke();

        // 3对关节步足
        const legs = [
          [0.24, -0.02, 0.48, -0.08, 0.58, 0.06],
          [0.25, 0.08, 0.52, 0.12, 0.58, 0.28],
          [0.20, 0.18, 0.42, 0.28, 0.44, 0.44]
        ];
        legs.forEach(([x0, y0, x1, y1, x2, y2]) => {
          g.beginPath();
          g.moveTo(dir * x0 * s, y0 * s);
          g.lineTo(dir * x1 * s, y1 * s);
          g.lineTo(dir * x2 * s, y2 * s);
          g.stroke();
        });
      });
      break;
    }

    case 4: {
      // 狮子座：火焰状蓬松鬃毛 + 健美狮身 + 迈步四足 + 尾端毛球
      // 后半躯干与四肢
      g.beginPath();
      g.moveTo(-0.22 * s, -0.14 * s);
      g.quadraticCurveTo(0.06 * s, -0.08 * s, 0.32 * s, -0.10 * s); // 矫健腰背
      g.quadraticCurveTo(0.44 * s, 0.04 * s, 0.46 * s, 0.36 * s); // 后腿
      g.lineTo(0.36 * s, 0.36 * s); g.lineTo(0.28 * s, 0.14 * s);
      g.lineTo(0.18 * s, 0.34 * s); g.lineTo(0.10 * s, 0.34 * s); g.lineTo(0.16 * s, 0.12 * s);
      g.quadraticCurveTo(-0.04 * s, 0.14 * s, -0.16 * s, 0.12 * s);
      g.lineTo(-0.22 * s, 0.38 * s); g.lineTo(-0.32 * s, 0.38 * s); g.lineTo(-0.30 * s, 0.12 * s);
      g.lineTo(-0.46 * s, 0.26 * s); g.lineTo(-0.52 * s, 0.20 * s); g.lineTo(-0.34 * s, -0.02 * s);
      g.closePath(); g.fill(); g.stroke();

      // 锯齿火焰状大鬃毛
      g.fillStyle = fillDeep;
      g.beginPath();
      const mx = -0.34 * s, my = -0.24 * s, mr = 0.22 * s;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = mr * (i % 2 === 0 ? 1.12 : 0.84);
        const px = mx + Math.cos(a) * r, py = my + Math.sin(a) * r;
        i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.closePath(); g.fill(); g.stroke();

      // 狮子面部侧面轮廓
      g.fillStyle = fillCol;
      g.beginPath();
      g.arc(mx - 0.04 * s, my - 0.02 * s, 0.11 * s, 0, Math.PI * 2);
      g.fill(); g.stroke();

      // S形长狮尾与尾簇
      g.beginPath();
      g.moveTo(0.34 * s, -0.08 * s);
      g.bezierCurveTo(0.56 * s, -0.26 * s, 0.72 * s, 0.04 * s, 0.60 * s, 0.14 * s);
      g.stroke();
      g.fillStyle = fillDeep;
      g.beginPath(); g.arc(0.60 * s, 0.14 * s, 0.045 * s, 0, Math.PI * 2); g.fill(); g.stroke();
      break;
    }

    case 5: {
      // 处女座：双翼舒展、垂坠百褶长裙与手持麦穗的女神
      // 多层羽毛双翼
      [-1, 1].forEach((dir) => {
        g.fillStyle = fillCol;
        g.beginPath();
        g.moveTo(dir * 0.10 * s, -0.24 * s);
        g.quadraticCurveTo(dir * 0.58 * s, -0.48 * s, dir * 0.60 * s, -0.18 * s);
        g.lineTo(dir * 0.44 * s, -0.14 * s);
        g.lineTo(dir * 0.52 * s, -0.06 * s);
        g.lineTo(dir * 0.36 * s, -0.04 * s);
        g.lineTo(dir * 0.42 * s, 0.04 * s);
        g.quadraticCurveTo(dir * 0.24 * s, 0.06 * s, dir * 0.10 * s, -0.04 * s);
        g.closePath(); g.fill(); g.stroke();
      });

      // 头与发髻
      g.fillStyle = fillDeep;
      g.beginPath(); g.arc(0, -0.46 * s, 0.075 * s, 0, Math.PI * 2); g.fill(); g.stroke();
      // 修身长裙与褶皱线条
      g.fillStyle = fillCol;
      g.beginPath();
      g.moveTo(-0.11 * s, -0.32 * s); g.lineTo(0.11 * s, -0.32 * s);
      g.quadraticCurveTo(0.10 * s, -0.06 * s, 0.24 * s, 0.46 * s);
      g.quadraticCurveTo(0, 0.52 * s, -0.24 * s, 0.46 * s);
      g.quadraticCurveTo(-0.10 * s, -0.06 * s, -0.11 * s, -0.32 * s);
      g.closePath(); g.fill(); g.stroke();

      // 手臂与麦穗细节
      g.strokeStyle = strokeCol;
      g.beginPath();
      g.moveTo(0.11 * s, -0.26 * s); g.lineTo(0.32 * s, 0.06 * s);
      g.moveTo(0.28 * s, 0.28 * s); g.lineTo(0.36 * s, -0.06 * s); // 麦杆
      g.stroke();
      g.fillStyle = fillDeep;
      for (let k = 0; k < 4; k++) {
        traceSafeEllipse(g, (0.33 + k * 0.01) * s, (0.08 - k * 0.045) * s, 0.025 * s, 0.014 * s, -0.5);
        g.fill();
      }
      g.strokeStyle = detailCol; g.lineWidth = lwSub;
      g.beginPath();
      g.moveTo(-0.04 * s, -0.04 * s); g.lineTo(-0.10 * s, 0.44 * s);
      g.moveTo(0.05 * s, -0.04 * s); g.lineTo(0.10 * s, 0.45 * s);
      g.stroke();
      break;
    }

    case 6: {
      // 天秤座：雕花底座、立柱、天平横梁、双链与悬盘
      g.fillStyle = fillDeep;
      g.beginPath();
      g.moveTo(-0.24 * s, 0.46 * s); g.lineTo(0.24 * s, 0.46 * s);
      g.lineTo(0.16 * s, 0.38 * s); g.lineTo(-0.16 * s, 0.38 * s);
      g.closePath(); g.fill(); g.stroke();
      // 立柱与顶环
      g.fillRect(-0.025 * s, -0.44 * s, 0.05 * s, 0.82 * s);
      g.strokeRect(-0.025 * s, -0.44 * s, 0.05 * s, 0.82 * s);
      g.beginPath(); g.arc(0, -0.49 * s, 0.05 * s, 0, Math.PI * 2); g.fill(); g.stroke();
      // 花形横梁
      g.beginPath();
      g.moveTo(-0.48 * s, -0.18 * s);
      g.quadraticCurveTo(-0.24 * s, -0.32 * s, 0, -0.22 * s);
      g.quadraticCurveTo(0.24 * s, -0.32 * s, 0.48 * s, -0.18 * s);
      g.stroke();
      // 左右秤盘
      [-0.44, 0.44].forEach((px) => {
        g.strokeStyle = detailCol; g.lineWidth = lwSub;
        g.beginPath();
        g.moveTo(px * s, -0.19 * s); g.lineTo((px - 0.16) * s, 0.20 * s);
        g.moveTo(px * s, -0.19 * s); g.lineTo(px * s, 0.20 * s);
        g.moveTo(px * s, -0.19 * s); g.lineTo((px + 0.16) * s, 0.20 * s);
        g.stroke();
        g.strokeStyle = strokeCol; g.lineWidth = lwMain;
        g.fillStyle = fillCol;
        g.beginPath();
        g.arc(px * s, 0.20 * s, 0.17 * s, 0, Math.PI);
        g.closePath(); g.fill(); g.stroke();
      });
      break;
    }

    case 7: {
      // 天蝎座：双巨钳 + 八只关节足 + 5节弯尾 + 锐利毒刺
      // 头胸与腹部体节
      traceSafeEllipse(g, -0.16 * s, -0.06 * s, 0.20 * s, 0.11 * s, 0.2);
      g.fill(); g.stroke();

      // 一对粗壮带弯钩蝎钳
      [-1, 1].forEach((dir) => {
        g.fillStyle = fillDeep;
        g.beginPath();
        g.moveTo(-0.32 * s, (-0.08 + dir * 0.05) * s);
        g.quadraticCurveTo(-0.56 * s, (-0.12 + dir * 0.14) * s, -0.62 * s, (-0.10 + dir * 0.26) * s);
        g.quadraticCurveTo(-0.68 * s, (-0.10 + dir * 0.12) * s, -0.50 * s, (-0.10 + dir * 0.10) * s);
        g.stroke();
        traceSafeEllipse(g, -0.56 * s, (-0.10 + dir * 0.22) * s, 0.08 * s, 0.04 * s, dir * 0.6);
        g.fill(); g.stroke();
      });

      // 4对对称蝎足
      g.strokeStyle = detailCol; g.lineWidth = lwSub;
      for (let i = 0; i < 4; i++) {
        const bx = (-0.22 + i * 0.08) * s;
        g.beginPath();
        g.moveTo(bx, -0.13 * s); g.lineTo(bx - 0.04 * s, -0.28 * s); g.lineTo(bx + 0.06 * s, -0.34 * s);
        g.moveTo(bx, 0.05 * s); g.lineTo(bx - 0.06 * s, 0.22 * s); g.lineTo(bx + 0.04 * s, 0.30 * s);
        g.stroke();
      }

      // 5节高扬弧形蝎尾 + 尾端毒刺
      g.strokeStyle = strokeCol; g.lineWidth = lwMain; g.fillStyle = fillCol;
      const tailSegs = [
        [0.06, 0.04, 0.065, 0.4], [0.16, 0.22, 0.058, 0.8], [0.30, 0.38, 0.052, 0.3],
        [0.48, 0.38, 0.046, -0.5], [0.58, 0.20, 0.042, -1.2]
      ];
      tailSegs.forEach(([tx, ty, tr, rot]) => {
        traceSafeEllipse(g, tx * s, ty * s, tr * 1.4, tr * 0.9, rot);
        g.fill(); g.stroke();
      });
      // 毒刺
      g.fillStyle = fillDeep;
      g.beginPath();
      g.moveTo(0.56 * s, 0.14 * s);
      g.quadraticCurveTo(0.58 * s, -0.02 * s, 0.42 * s, -0.04 * s);
      g.quadraticCurveTo(0.52 * s, 0.06 * s, 0.50 * s, 0.14 * s);
      g.closePath(); g.fill(); g.stroke();
      break;
    }

    case 8: {
      // 射手座：半人马射手（奔腾马身 + 人身 + 飘扬披风 + 满月长弓）
      // 马身与奔跑四蹄
      g.beginPath();
      g.moveTo(-0.46 * s, 0.08 * s);
      g.quadraticCurveTo(-0.22 * s, 0.04 * s, -0.06 * s, 0.02 * s);
      g.lineTo(-0.08 * s, -0.32 * s); // 人类上身背线
      g.lineTo(0.06 * s, -0.32 * s); // 胸膛
      g.lineTo(0.10 * s, 0.06 * s);
      // 前蹄跃起
      g.lineTo(0.32 * s, 0.16 * s); g.lineTo(0.24 * s, 0.34 * s); g.lineTo(0.16 * s, 0.30 * s); g.lineTo(0.22 * s, 0.18 * s);
      g.lineTo(0.06 * s, 0.16 * s); g.lineTo(0.10 * s, 0.44 * s); g.lineTo(0.02 * s, 0.44 * s); g.lineTo(-0.04 * s, 0.18 * s);
      // 马腹与后腿
      g.quadraticCurveTo(-0.22 * s, 0.22 * s, -0.34 * s, 0.18 * s);
      g.lineTo(-0.56 * s, 0.44 * s); g.lineTo(-0.62 * s, 0.40 * s); g.lineTo(-0.44 * s, 0.12 * s);
      g.closePath(); g.fill(); g.stroke();

      // 射手头部、马尾与飘风披肩
      g.fillStyle = fillDeep;
      g.beginPath(); g.arc(-0.02 * s, -0.44 * s, 0.068 * s, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = fillCol;
      g.beginPath();
      g.moveTo(-0.08 * s, -0.30 * s);
      g.quadraticCurveTo(-0.38 * s, -0.32 * s, -0.50 * s, -0.14 * s);
      g.quadraticCurveTo(-0.30 * s, -0.18 * s, -0.08 * s, -0.14 * s);
      g.closePath(); g.fill(); g.stroke();
      g.beginPath();
      g.moveTo(-0.46 * s, 0.08 * s);
      g.quadraticCurveTo(-0.68 * s, 0.04 * s, -0.66 * s, 0.28 * s);
      g.stroke();

      // 手臂、反曲长弓、弓弦与羽箭
      g.beginPath();
      g.moveTo(0.04 * s, -0.26 * s); g.lineTo(0.38 * s, -0.20 * s);
      g.moveTo(-0.02 * s, -0.24 * s); g.lineTo(-0.18 * s, -0.14 * s);
      g.stroke();
      g.lineWidth = lwMain * 1.3;
      g.beginPath();
      g.arc(0.08 * s, -0.14 * s, 0.36 * s, -Math.PI * 0.40, Math.PI * 0.28);
      g.stroke();
      g.lineWidth = lwSub;
      g.beginPath();
      g.moveTo(0.20 * s, -0.48 * s); g.lineTo(-0.18 * s, -0.14 * s); g.lineTo(0.32 * s, 0.14 * s);
      g.stroke();
      g.lineWidth = lwMain;
      g.beginPath();
      g.moveTo(-0.18 * s, -0.14 * s); g.lineTo(0.68 * s, -0.25 * s);
      g.moveTo(0.56 * s, -0.30 * s); g.lineTo(0.68 * s, -0.25 * s); g.lineTo(0.58 * s, -0.17 * s);
      g.stroke();
      break;
    }

    case 9: {
      // 摩羯座：山羊前身（弯角山羊胡与前蹄）+ 盘卷鱼尾与扇形尾鳍
      g.beginPath();
      g.moveTo(-0.56 * s, -0.22 * s); // 羊吻
      g.lineTo(-0.44 * s, -0.34 * s); // 额头
      g.quadraticCurveTo(-0.24 * s, -0.24 * s, -0.12 * s, -0.06 * s); // 颈背
      g.quadraticCurveTo(0.06 * s, 0.12 * s, 0.24 * s, 0.08 * s); // 鱼背
      g.quadraticCurveTo(0.46 * s, 0.04 * s, 0.56 * s, -0.18 * s); // 上翘鱼尾
      // 扇形大尾鳍
      g.lineTo(0.72 * s, -0.34 * s);
      g.quadraticCurveTo(0.64 * s, -0.16 * s, 0.72 * s, -0.02 * s);
      g.lineTo(0.54 * s, -0.08 * s);
      // 鱼腹与山羊前蹄
      g.quadraticCurveTo(0.38 * s, 0.26 * s, 0.06 * s, 0.28 * s);
      g.quadraticCurveTo(-0.14 * s, 0.28 * s, -0.24 * s, 0.16 * s);
      g.lineTo(-0.18 * s, 0.36 * s); g.lineTo(-0.26 * s, 0.38 * s); g.lineTo(-0.34 * s, 0.12 * s);
      g.lineTo(-0.44 * s, 0.30 * s); g.lineTo(-0.50 * s, 0.26 * s); g.lineTo(-0.40 * s, -0.02 * s);
      g.lineTo(-0.54 * s, -0.12 * s); // 山羊胡须
      g.closePath(); g.fill(); g.stroke();

      // 长节纹山羊角
      g.fillStyle = fillDeep;
      g.beginPath();
      g.moveTo(-0.44 * s, -0.32 * s);
      g.quadraticCurveTo(-0.24 * s, -0.58 * s, 0.02 * s, -0.46 * s);
      g.quadraticCurveTo(-0.22 * s, -0.48 * s, -0.36 * s, -0.28 * s);
      g.closePath(); g.fill(); g.stroke();

      // 鱼尾鳞片弧线细节
      g.strokeStyle = detailCol; g.lineWidth = lwSub;
      g.beginPath();
      g.arc(0.16 * s, 0.16 * s, 0.08 * s, -0.6, 0.8);
      g.arc(0.28 * s, 0.12 * s, 0.08 * s, -0.6, 0.8);
      g.stroke();
      break;
    }

    case 10: {
      // 水瓶座：跪姿青年抱双耳希腊陶罐，倾泻出层叠交错的星河水波
      // 人物剪影
      g.fillStyle = fillDeep;
      g.beginPath(); g.arc(-0.34 * s, -0.36 * s, 0.075 * s, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = fillCol;
      g.beginPath();
      g.moveTo(-0.44 * s, -0.22 * s); g.lineTo(-0.24 * s, -0.22 * s);
      g.lineTo(-0.18 * s, 0.16 * s); g.lineTo(-0.42 * s, 0.38 * s);
      g.lineTo(-0.56 * s, 0.34 * s); g.lineTo(-0.46 * s, 0.08 * s);
      g.closePath(); g.fill(); g.stroke();

      // 倾斜的双耳希腊宝瓶
      g.save();
      g.translate(-0.10 * s, -0.22 * s);
      g.rotate(0.75);
      g.fillStyle = fillDeep;
      g.beginPath();
      g.moveTo(-0.08 * s, -0.24 * s); g.lineTo(0.08 * s, -0.24 * s);
      g.lineTo(0.06 * s, -0.14 * s);
      g.bezierCurveTo(0.22 * s, -0.04 * s, 0.20 * s, 0.22 * s, 0.07 * s, 0.28 * s);
      g.lineTo(-0.07 * s, 0.28 * s);
      g.bezierCurveTo(-0.20 * s, 0.22 * s, -0.22 * s, -0.04 * s, -0.06 * s, -0.14 * s);
      g.closePath(); g.fill(); g.stroke();
      // 双耳提手
      g.beginPath();
      g.arc(-0.11 * s, -0.08 * s, 0.07 * s, Math.PI * 0.5, Math.PI * 1.5);
      g.arc(0.11 * s, -0.08 * s, 0.07 * s, -Math.PI * 0.5, Math.PI * 0.5);
      g.stroke();
      g.restore();

      // 倾泻而下的多层星水波浪
      for (let w = 0; w < 3; w++) {
        g.strokeStyle = w === 1 ? strokeCol : detailCol;
        g.lineWidth = w === 1 ? lwMain : lwSub;
        const ox = w * 0.05 * s;
        g.beginPath();
        g.moveTo(0.04 * s + ox, -0.14 * s);
        g.bezierCurveTo(0.36 * s + ox, -0.02 * s, 0.04 * s + ox, 0.22 * s, 0.42 * s + ox * 1.6, 0.48 * s);
        g.stroke();
      }
      break;
    }

    case 11:
    default: {
      // 双鱼座：两条带背鳍胸鳍与分叉尾鳍的游弋双鱼，尾系长丝带
      // 飘逸丝带结
      g.strokeStyle = strokeCol;
      g.beginPath();
      g.moveTo(-0.30 * s, 0.02 * s);
      g.bezierCurveTo(-0.18 * s, 0.24 * s, -0.08 * s, 0.36 * s, 0.02 * s, 0.44 * s);
      g.bezierCurveTo(0.14 * s, 0.34 * s, 0.24 * s, 0.22 * s, 0.34 * s, -0.04 * s);
      g.stroke();
      g.fillStyle = fillDeep;
      g.beginPath(); g.arc(0.02 * s, 0.44 * s, 0.035 * s, 0, Math.PI * 2); g.fill(); g.stroke();

      // 绘一条精细锦鲤风星鱼
      const drawDetailedFish = (fx, fy, rot, scaleF) => {
        g.save();
        g.translate(fx * s, fy * s);
        g.rotate(rot);
        g.scale(scaleF, scaleF);
        // 背鳍与腹鳍
        g.fillStyle = fillDeep;
        g.beginPath();
        g.moveTo(-0.08 * s, -0.09 * s);
        g.quadraticCurveTo(0.02 * s, -0.22 * s, 0.14 * s, -0.08 * s);
        g.closePath(); g.fill(); g.stroke();
        g.beginPath();
        g.moveTo(-0.04 * s, 0.08 * s);
        g.lineTo(-0.12 * s, 0.18 * s); g.lineTo(0.06 * s, 0.09 * s);
        g.closePath(); g.fill(); g.stroke();

        // 鱼身与流线分叉尾鳍
        g.fillStyle = fillCol;
        g.beginPath();
        g.moveTo(0.24 * s, 0);
        g.quadraticCurveTo(0.04 * s, -0.15 * s, -0.22 * s, -0.02 * s);
        g.lineTo(-0.38 * s, -0.15 * s);
        g.quadraticCurveTo(-0.30 * s, 0, -0.38 * s, 0.15 * s);
        g.lineTo(-0.22 * s, 0.02 * s);
        g.quadraticCurveTo(0.04 * s, 0.15 * s, 0.24 * s, 0);
        g.closePath(); g.fill(); g.stroke();

        // 鱼鳃线与鱼眼
        g.strokeStyle = detailCol; g.lineWidth = lwSub;
        g.beginPath();
        g.arc(0.11 * s, 0, 0.06 * s, Math.PI * 0.65, Math.PI * 1.35);
        g.stroke();
        g.fillStyle = strokeCol;
        g.beginPath(); g.arc(0.16 * s, -0.025 * s, 0.015 * s, 0, Math.PI * 2); g.fill();
        g.restore();
      };
      drawDetailedFish(-0.44, -0.16, -2.45, 1.0);
      drawDetailedFish(0.42, -0.24, -0.78, 0.96);
      break;
    }
  }
  g.restore();
}

// 绘制大比例真实星座星图（与形象颜色明确区分）
function drawZodiacConstellation(g, idx, cx, cy, s, pal) {
  const data = ZODIAC_DATA[idx] || ZODIAC_DATA[0];
  const pts = data.stars.map(([nx, ny, mag]) => ({
    x: cx + nx * s,
    y: cy + ny * s,
    mag
  }));

  g.save();
  // 1. 星座连线（高亮度星光银/冰白，细而锐利）
  g.strokeStyle = `rgba(${pal.starLineRGB}, 0.68)`;
  g.lineWidth = Math.max(1.6, s * 0.010);
  g.beginPath();
  data.edges.forEach(([i, j]) => {
    if (pts[i] && pts[j]) {
      g.moveTo(pts[i].x, pts[i].y);
      g.lineTo(pts[j].x, pts[j].y);
    }
  });
  g.stroke();

  // 2. 星座星点与主星光芒
  pts.forEach((pt) => {
    const r = pt.mag === 1 ? Math.max(4.6, s * 0.026) : (pt.mag === 2 ? Math.max(3.2, s * 0.018) : Math.max(2.2, s * 0.012));
    const halo = g.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * 3.6);
    halo.addColorStop(0, `rgba(${pal.starRGB}, 0.94)`);
    halo.addColorStop(0.35, `rgba(${pal.starLineRGB}, 0.40)`);
    halo.addColorStop(1, `rgba(${pal.starLineRGB}, 0)`);
    g.fillStyle = halo;
    g.beginPath();
    g.arc(pt.x, pt.y, r * 3.6, 0, Math.PI * 2);
    g.fill();

    if (pt.mag === 1) {
      const len = r * 3.5;
      g.strokeStyle = `rgba(${pal.starRGB}, 0.85)`;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(pt.x - len, pt.y); g.lineTo(pt.x + len, pt.y);
      g.moveTo(pt.x, pt.y - len); g.lineTo(pt.x, pt.y + len);
      g.stroke();
    }

    g.fillStyle = `rgba(${pal.starRGB}, 0.98)`;
    g.beginPath();
    g.arc(pt.x, pt.y, r * 0.72, 0, Math.PI * 2);
    g.fill();
  });
  g.restore();
}

// 辅助：带微光山脊高光的多层山脉剪影
function drawHorizonMountains(g, lv, seed, baseY, amp, color, rimColor, W, H, steps = 9) {
  const pts = [{ x: 0, y: baseY }];
  for (let i = 1; i <= steps; i++) {
    pts.push({
      x: (i / steps) * W,
      y: baseY + (bgRand(seed + i * 3, lv) - 0.5) * amp
    });
  }
  const trace = () => {
    g.beginPath();
    g.moveTo(0, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const mx = (pts[i - 1].x + pts[i].x) * 0.5;
      const my = (pts[i - 1].y + pts[i].y) * 0.5;
      g.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, mx, my);
    }
    g.lineTo(W, pts[pts.length - 1].y);
  };
  trace();
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.closePath();
  g.fillStyle = color;
  g.fill();

  if (rimColor) {
    trace();
    g.strokeStyle = rimColor;
    g.lineWidth = 1.4;
    g.stroke();
  }
}

function drawHorizonPine(g, x, baseY, h, color) {
  g.fillStyle = color;
  const w = h * 0.44;
  g.fillRect(x - w * 0.08, baseY - h * 0.2, w * 0.16, h * 0.2);
  for (let t = 0; t < 4; t++) {
    const ty = baseY - h * (0.18 + t * 0.19);
    const tw = w * (1 - t * 0.20);
    g.beginPath();
    g.moveTo(x, ty - h * 0.30);
    g.lineTo(x + tw * 0.5, ty);
    g.lineTo(x - tw * 0.5, ty);
    g.closePath();
    g.fill();
  }
}

function drawHorizonWater(g, horY, pal, W, H) {
  const wg = g.createLinearGradient(0, horY, 0, H);
  wg.addColorStop(0, pal.waterTop);
  wg.addColorStop(1, pal.waterBot);
  g.fillStyle = wg;
  g.fillRect(0, horY, W, H - horY);
  g.fillStyle = `rgba(${pal.starLineRGB}, 0.22)`;
  g.fillRect(0, horY, W, 1.8);
  for (let i = 0; i < 24; i++) {
    const x = bgRand(i * 3 + 1, 9) * W;
    const y = horY + 6 + bgRand(i * 3 + 2, 9) * (H - horY - 12);
    const w = 14 + bgRand(i * 3 + 3, 9) * 58;
    g.fillStyle = `rgba(${pal.starRGB}, ${0.08 + bgRand(i * 7, 9) * 0.10})`;
    g.fillRect(x - w * 0.5, y, w, 1.4);
  }
}

// 12 种精细底部景物剪影
function drawHorizonLandscape(g, idx, lv, pal, W, H) {
  const u = Math.min(W, H);
  const rimCol = `rgba(${pal.starLineRGB}, 0.16)`;

  switch (idx) {
    case 0: {
      // 0: 险峻高山、松林密布与林间亮灯木屋
      drawHorizonMountains(g, lv, 11, H * 0.72, H * 0.18, pal.hillFar, rimCol, W, H, 10);
      drawHorizonMountains(g, lv, 19, H * 0.80, H * 0.12, pal.hillMid, null, W, H, 8);
      drawHorizonMountains(g, lv, 23, H * 0.88, H * 0.08, pal.hillNear, null, W, H, 7);
      [0.05, 0.10, 0.15, 0.21, 0.26, 0.72, 0.77, 0.83, 0.89, 0.94].forEach((px, k) => {
        drawHorizonPine(g, W * px, H * (0.94 - (k % 2) * 0.03), H * (0.14 + (k % 3) * 0.045), pal.hillNear);
      });
      // 山坡小木屋
      const cx = W * 0.52, cy = H * 0.90, cw = u * 0.055, ch = u * 0.036;
      g.fillStyle = pal.hillNear;
      g.fillRect(cx - cw * 0.5, cy - ch, cw, ch);
      g.beginPath(); g.moveTo(cx - cw * 0.65, cy - ch); g.lineTo(cx, cy - ch * 1.75); g.lineTo(cx + cw * 0.65, cy - ch); g.closePath(); g.fill();
      g.fillStyle = `rgba(${pal.warmRGB}, 0.88)`;
      g.fillRect(cx - cw * 0.16, cy - ch * 0.65, cw * 0.32, ch * 0.38);
      break;
    }

    case 1: {
      // 1: 双层古罗马高架水道桥与幽谷
      drawHorizonMountains(g, lv, 31, H * 0.74, H * 0.16, pal.hillFar, rimCol, W, H, 8);
      const topY = H * 0.76, midY = H * 0.84;
      g.fillStyle = pal.hillNear;
      g.fillRect(0, topY, W, H * 0.022);
      g.fillRect(0, midY, W, H * 0.020);
      // 上层小拱门
      const uArches = 14, uw = W / uArches;
      for (let i = 0; i < uArches; i++) {
        const ax = i * uw;
        g.fillRect(ax, topY + H * 0.02, uw * 0.30, midY - topY);
        g.beginPath();
        g.moveTo(ax, topY + H * 0.02); g.lineTo(ax + uw, topY + H * 0.02);
        g.lineTo(ax + uw, topY + uw * 0.45);
        g.arc(ax + uw * 0.5, topY + uw * 0.45, uw * 0.35, 0, Math.PI, true);
        g.closePath(); g.fill();
      }
      // 下层大拱门
      const lArches = 7, lw = W / lArches;
      for (let i = 0; i < lArches; i++) {
        const ax = i * lw;
        g.fillRect(ax, midY, lw * 0.28, H - midY);
        g.beginPath();
        g.moveTo(ax, midY + H * 0.018); g.lineTo(ax + lw, midY + H * 0.018);
        g.lineTo(ax + lw, midY + lw * 0.42);
        g.arc(ax + lw * 0.5, midY + lw * 0.42, lw * 0.36, 0, Math.PI, true);
        g.closePath(); g.fill();
      }
      break;
    }

    case 2: {
      // 2: 多层次都会天际线与摩天双塔
      // 远景建筑轮廓
      for (let i = 0; i < 22; i++) {
        const bx = (i / 22) * W, bw = W / 20;
        const bh = H * (0.14 + bgRand(i * 5, lv) * 0.16);
        g.fillStyle = pal.hillFar;
        g.fillRect(bx, H - bh, bw - 2, bh);
      }
      // 近景高楼、退台大厦与双子塔
      for (let i = 0; i < 18; i++) {
        const bx = (i / 18) * W, bw = W / 17;
        const isTwin = (i === 7 || i === 10);
        const bh = H * (isTwin ? 0.31 : (0.10 + bgRand(i * 3, lv) * 0.14));
        g.fillStyle = isTwin ? pal.hillNear : pal.hillMid;
        g.fillRect(bx, H - bh, bw - 2, bh);
        if (isTwin) {
          g.fillRect(bx + bw * 0.15, H - bh - H * 0.03, bw * 0.7, H * 0.03);
          g.fillRect(bx + bw * 0.46, H - bh - H * 0.08, 3, H * 0.05);
          g.fillStyle = `rgba(${pal.warmRGB}, 0.90)`;
          g.beginPath(); g.arc(bx + bw * 0.46 + 1.5, H - bh - H * 0.08, 2.5, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = `rgba(${pal.warmRGB}, 0.52)`;
        for (let wy = H - bh + 10; wy < H - 10; wy += 10) {
          for (let wx = bx + 5; wx < bx + bw - 7; wx += 8) {
            if (bgRand(wx * 3 + wy, lv) > 0.50) g.fillRect(wx, wy, 3.2, 4.2);
          }
        }
      }
      break;
    }

    case 3: {
      // 3: 沧海层浪、礁岩与海岬条纹灯塔
      drawHorizonWater(g, H * 0.78, pal, W, H);
      // 白色海浪涌线
      g.strokeStyle = `rgba(${pal.starLineRGB}, 0.25)`;
      g.lineWidth = 1.6;
      for (let w = 0; w < 3; w++) {
        const wy = H * (0.83 + w * 0.055);
        g.beginPath();
        for (let x = 0; x <= W; x += 40) {
          const y = wy + Math.sin(x * 0.025 + w) * 4;
          x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.stroke();
      }
      // 悬崖与礁石
      g.fillStyle = pal.hillNear;
      g.beginPath();
      g.moveTo(W * 0.64, H); g.lineTo(W * 0.72, H * 0.76); g.lineTo(W * 0.86, H * 0.74);
      g.lineTo(W, H * 0.78); g.lineTo(W, H); g.closePath(); g.fill();

      // 精细灯塔（底座+塔身+观景台+灯室+光束）
      const lx = W * 0.81, ly = H * 0.75, th = H * 0.17, tw = u * 0.034;
      const beam = g.createLinearGradient(lx, ly - th, lx - W * 0.35, ly - th * 1.4);
      beam.addColorStop(0, `rgba(${pal.warmRGB}, 0.34)`);
      beam.addColorStop(1, `rgba(${pal.warmRGB}, 0)`);
      g.fillStyle = beam;
      g.beginPath(); g.moveTo(lx, ly - th); g.lineTo(lx - W * 0.42, ly - th * 1.65); g.lineTo(lx - W * 0.42, ly - th * 0.65); g.closePath(); g.fill();

      g.fillStyle = pal.hillNear;
      g.beginPath();
      g.moveTo(lx - tw * 0.7, ly); g.lineTo(lx - tw * 0.42, ly - th);
      g.lineTo(lx + tw * 0.42, ly - th); g.lineTo(lx + tw * 0.7, ly); g.closePath(); g.fill();
      g.fillRect(lx - tw * 0.65, ly - th, tw * 1.3, th * 0.08);
      g.beginPath(); g.arc(lx, ly - th - tw * 0.32, tw * 0.42, Math.PI, 0); g.fill();
      g.fillStyle = `rgba(${pal.warmRGB}, 0.94)`;
      g.beginPath(); g.arc(lx, ly - th - tw * 0.12, tw * 0.26, 0, Math.PI * 2); g.fill();
      break;
    }

    case 4: {
      // 4: 雄浑分层大峡谷与悬崖古松
      drawHorizonMountains(g, lv, 51, H * 0.72, H * 0.16, pal.hillFar, rimCol, W, H, 9);
      // 谷间薄雾
      const mist = g.createLinearGradient(0, H * 0.76, 0, H * 0.90);
      mist.addColorStop(0, `rgba(${pal.glowRGB}, 0)`);
      mist.addColorStop(0.5, `rgba(${pal.glowRGB}, 0.14)`);
      mist.addColorStop(1, `rgba(${pal.glowRGB}, 0)`);
      g.fillStyle = mist; g.fillRect(0, H * 0.76, W, H * 0.14);

      g.fillStyle = pal.hillNear;
      g.beginPath();
      g.moveTo(0, H); g.lineTo(0, H * 0.64); g.lineTo(W * 0.18, H * 0.68); g.lineTo(W * 0.28, H * 0.80);
      g.lineTo(W * 0.45, H * 0.91); g.lineTo(W * 0.60, H * 0.87); g.lineTo(W * 0.78, H * 0.72);
      g.lineTo(W * 0.88, H * 0.64); g.lineTo(W, H * 0.62); g.lineTo(W, H); g.closePath(); g.fill();
      drawHorizonPine(g, W * 0.11, H * 0.67, H * 0.14, pal.hillNear);
      drawHorizonPine(g, W * 0.88, H * 0.65, H * 0.15, pal.hillNear);
      break;
    }

    case 5: {
      // 5: 江南水榭飞檐亭、石阶、垂柳与镜湖
      drawHorizonMountains(g, lv, 61, H * 0.72, H * 0.12, pal.hillFar, rimCol, W, H, 8);
      drawHorizonWater(g, H * 0.80, pal, W, H);
      // 岸堤与石栏
      g.fillStyle = pal.hillNear;
      g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.76); g.quadraticCurveTo(W * 0.28, H * 0.77, W * 0.44, H * 0.85); g.lineTo(0, H * 0.86); g.closePath(); g.fill();
      // 双层飞檐古亭
      const px = W * 0.25, py = H * 0.78, pw = u * 0.14, ph = u * 0.13;
      g.fillRect(px - pw * 0.34, py - ph * 0.56, pw * 0.08, ph * 0.60);
      g.fillRect(px + pw * 0.26, py - ph * 0.56, pw * 0.08, ph * 0.60);
      for (let t = 0; t < 2; t++) {
        const ry = py - ph * (0.52 + t * 0.24), rw = pw * (1.15 - t * 0.32);
        g.beginPath();
        g.moveTo(px - rw * 0.65, ry - ph * 0.08);
        g.quadraticCurveTo(px - rw * 0.24, ry + ph * 0.04, px, ry - ph * 0.24);
        g.quadraticCurveTo(px + rw * 0.24, ry + ph * 0.04, px + rw * 0.65, ry - ph * 0.08);
        g.lineTo(px + rw * 0.45, ry + ph * 0.07); g.lineTo(px - rw * 0.45, ry + ph * 0.07); g.closePath(); g.fill();
      }
      g.fillStyle = `rgba(${pal.warmRGB}, 0.88)`;
      g.beginPath(); g.arc(px, py - ph * 0.38, u * 0.011, 0, Math.PI * 2); g.fill();
      // 垂柳丝条
      g.strokeStyle = pal.hillNear; g.lineWidth = 2;
      g.beginPath(); g.moveTo(W * 0.06, H * 0.82); g.quadraticCurveTo(W * 0.08, H * 0.66, W * 0.14, H * 0.64); g.stroke();
      g.lineWidth = 1.1;
      for (let v = 0; v < 5; v++) {
        const vx = W * (0.09 + v * 0.016);
        g.beginPath(); g.moveTo(vx, H * 0.66); g.quadraticCurveTo(vx + 4, H * 0.74, vx + 2, H * 0.81); g.stroke();
      }
      break;
    }

    case 6: {
      // 6: 希腊帕特农神殿柱廊、三角山墙与苍柏
      drawHorizonMountains(g, lv, 71, H * 0.77, H * 0.10, pal.hillFar, rimCol, W, H, 7);
      const cx = W * 0.50, base = H * 0.87, tw = W * 0.48, ph = H * 0.17;
      g.fillStyle = pal.hillNear;
      // 三级台阶基座
      for (let s = 0; s < 3; s++) {
        const sw = tw + (2 - s) * W * 0.04;
        g.fillRect(cx - sw * 0.5, base + s * H * 0.042, sw, H * 0.045);
      }
      // 6 根带柱头的多立克立柱
      for (let c = 0; c < 6; c++) {
        const px = cx - tw * 0.42 + (c / 5) * tw * 0.84;
        const pw = u * 0.028;
        g.fillRect(px - pw * 0.5, base - ph, pw, ph);
        g.fillRect(px - pw * 0.72, base - ph, pw * 1.44, pw * 0.32);
      }
      // 檐部与三角形山墙
      g.fillRect(cx - tw * 0.49, base - ph - H * 0.022, tw * 0.98, H * 0.022);
      g.beginPath();
      g.moveTo(cx - tw * 0.52, base - ph - H * 0.022);
      g.lineTo(cx, base - ph - H * 0.085);
      g.lineTo(cx + tw * 0.52, base - ph - H * 0.022);
      g.closePath(); g.fill();
      // 殿心微光
      g.fillStyle = `rgba(${pal.warmRGB}, 0.45)`;
      g.fillRect(cx - tw * 0.05, base - ph * 0.55, tw * 0.10, ph * 0.55);
      break;
    }

    case 7: {
      // 7: 大漠沙丘棱线、古城残垣与沙漠驼队
      drawHorizonMountains(g, lv, 81, H * 0.75, H * 0.12, pal.hillFar, null, W, H, 5);
      // 中景沙丘与亮棱线
      g.fillStyle = pal.hillMid;
      g.beginPath();
      g.moveTo(0, H); g.lineTo(0, H * 0.82);
      g.bezierCurveTo(W * 0.28, H * 0.70, W * 0.66, H * 0.92, W, H * 0.78);
      g.lineTo(W, H); g.closePath(); g.fill();
      g.strokeStyle = rimCol; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(0, H * 0.82); g.bezierCurveTo(W * 0.28, H * 0.70, W * 0.66, H * 0.92, W, H * 0.78); g.stroke();

      // 古城墙垛口剪影
      g.fillStyle = pal.hillNear;
      g.fillRect(W * 0.10, H * 0.75, W * 0.14, H * 0.14);
      for (let b = 0; b < 4; b++) g.fillRect(W * (0.10 + b * 0.036), H * 0.73, W * 0.02, H * 0.02);
      // 沙丘脊上的小驼队剪影
      [0.64, 0.69, 0.74].forEach((cx) => {
        const x = W * cx, y = H * 0.83 - (cx - 0.64) * H * 0.35;
        g.fillRect(x - 6, y - 5, 12, 5);
        g.beginPath(); g.arc(x, y - 6, 4, Math.PI, 0); g.fill();
        g.fillRect(x + 5, y - 9, 3, 5);
        g.fillRect(x - 5, y, 2, 5); g.fillRect(x + 3, y, 2, 5);
      });
      // 近景沙丘
      g.beginPath();
      g.moveTo(0, H); g.lineTo(0, H * 0.89);
      g.bezierCurveTo(W * 0.36, H * 0.95, W * 0.70, H * 0.78, W, H * 0.87);
      g.lineTo(W, H); g.closePath(); g.fill();
      break;
    }

    case 8: {
      // 8: 宁静原野、荷兰格子风车与亮灯农舍
      drawHorizonMountains(g, lv, 91, H * 0.75, H * 0.10, pal.hillFar, rimCol, W, H, 6);
      g.fillStyle = pal.hillNear;
      g.beginPath(); g.moveTo(0, H); g.quadraticCurveTo(W * 0.62, H * 0.74, W, H * 0.85); g.lineTo(W, H); g.closePath(); g.fill();
      // 风车塔身
      const mx = W * 0.76, my = H * 0.81, mh = u * 0.21;
      g.beginPath();
      g.moveTo(mx - mh * 0.22, my); g.lineTo(mx - mh * 0.11, my - mh * 0.92);
      g.arc(mx, my - mh * 0.92, mh * 0.11, Math.PI, 0);
      g.lineTo(mx + mh * 0.22, my); g.closePath(); g.fill();
      // 格子风帆
      g.save();
      g.translate(mx, my - mh * 0.88);
      g.rotate(0.45);
      for (let b = 0; b < 4; b++) {
        g.rotate(Math.PI * 0.5);
        g.fillStyle = pal.hillNear; g.fillRect(-2, 0, 4, mh * 0.70);
        g.strokeStyle = `rgba(${pal.starLineRGB}, 0.42)`; g.lineWidth = 1.2;
        g.strokeRect(2, mh * 0.16, mh * 0.13, mh * 0.52);
        for (let r = 1; r <= 3; r++) {
          g.beginPath(); g.moveTo(2, mh * (0.16 + r * 0.13)); g.lineTo(2 + mh * 0.13, mh * (0.16 + r * 0.13)); g.stroke();
        }
      }
      g.restore();
      // 小农舍
      const hx = W * 0.60, hy = H * 0.85;
      g.fillStyle = pal.hillNear;
      g.fillRect(hx - 20, hy - 18, 40, 22);
      g.beginPath(); g.moveTo(hx - 25, hy - 18); g.lineTo(hx, hy - 34); g.lineTo(hx + 25, hy - 18); g.closePath(); g.fill();
      g.fillStyle = `rgba(${pal.warmRGB}, 0.88)`;
      g.fillRect(hx - 10, hy - 12, 8, 8); g.fillRect(hx + 4, hy - 12, 8, 8);
      break;
    }

    case 9: {
      // 9: 海岸悬崖与三桅远洋帆船
      drawHorizonMountains(g, lv, 101, H * 0.72, H * 0.12, pal.hillFar, rimCol, W, H, 6);
      drawHorizonWater(g, H * 0.78, pal, W, H);
      // 精细三桅帆船
      const sx = W * 0.34, sy = H * 0.79, ss = u * 0.19;
      g.fillStyle = pal.hillNear;
      g.beginPath();
      g.moveTo(sx - ss * 0.68, sy - ss * 0.14); g.lineTo(sx + ss * 0.72, sy - ss * 0.14);
      g.lineTo(sx + ss * 0.88, sy - ss * 0.24); // 斜桅
      g.lineTo(sx + ss * 0.62, sy - ss * 0.08);
      g.lineTo(sx + ss * 0.44, sy + ss * 0.04); g.lineTo(sx - ss * 0.46, sy + ss * 0.04);
      g.closePath(); g.fill();
      // 三根桅杆与多层横帆
      [-0.32, 0.0, 0.30].forEach((mx, k) => {
        const mh = k === 1 ? 0.86 : 0.68;
        g.fillRect(sx + mx * ss - 1.5, sy - ss * mh, 3, ss * mh);
        for (let tier = 0; tier < 2; tier++) {
          const sw = ss * (0.24 - tier * 0.06), syTop = sy - ss * (mh - 0.08 - tier * 0.26);
          g.beginPath();
          g.moveTo(sx + mx * ss - sw * 0.4, syTop);
          g.lineTo(sx + mx * ss + sw * 0.6, syTop);
          g.quadraticCurveTo(sx + mx * ss + sw * 0.75, syTop + ss * 0.11, sx + mx * ss + sw * 0.55, syTop + ss * 0.20);
          g.lineTo(sx + mx * ss - sw * 0.4, syTop + ss * 0.20);
          g.closePath(); g.fill();
        }
      });
      break;
    }

    case 10: {
      // 10: 深谷双层飞瀑、水雾与古石拱桥
      drawHorizonMountains(g, lv, 111, H * 0.71, H * 0.14, pal.hillFar, rimCol, W, H, 7);
      drawHorizonWater(g, H * 0.84, pal, W, H);
      // 发光飞瀑与水雾
      const fx = W * 0.62, fw = W * 0.095;
      const fg = g.createLinearGradient(fx, H * 0.67, fx, H * 0.85);
      fg.addColorStop(0, `rgba(${pal.starRGB}, 0.55)`);
      fg.addColorStop(1, `rgba(${pal.glowRGB}, 0.70)`);
      g.fillStyle = fg; g.fillRect(fx, H * 0.67, fw, H * 0.18);
      // 瀑布水流竖纹
      g.strokeStyle = `rgba(${pal.starRGB}, 0.45)`; g.lineWidth = 1.2;
      for (let s = 1; s <= 4; s++) {
        const sx = fx + (s / 5) * fw;
        g.beginPath(); g.moveTo(sx, H * 0.68); g.lineTo(sx, H * 0.84); g.stroke();
      }
      const mist = g.createRadialGradient(fx + fw * 0.5, H * 0.84, 0, fx + fw * 0.5, H * 0.84, fw * 1.4);
      mist.addColorStop(0, `rgba(${pal.starRGB}, 0.50)`);
      mist.addColorStop(1, `rgba(${pal.starRGB}, 0)`);
      g.fillStyle = mist; g.fillRect(fx - fw, H * 0.72, fw * 3, H * 0.20);

      // 石砌拱桥与栏杆
      g.fillStyle = pal.hillNear;
      g.beginPath();
      g.moveTo(W * 0.10, H * 0.88); g.quadraticCurveTo(W * 0.48, H * 0.72, W * 0.88, H * 0.88);
      g.lineTo(W * 0.88, H * 0.96); g.quadraticCurveTo(W * 0.48, H * 0.80, W * 0.10, H * 0.96);
      g.closePath(); g.fill();
      g.strokeStyle = rimCol; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(W * 0.10, H * 0.875); g.quadraticCurveTo(W * 0.48, H * 0.715, W * 0.88, H * 0.875); g.stroke();
      break;
    }

    case 11:
    default: {
      // 11: 跨海悬索大桥、远岸港湾楼群与桥灯倒影
      for (let i = 0; i < 20; i++) {
        const bx = (i / 20) * W, bw = W / 19, bh = H * (0.05 + bgRand(i * 4, lv) * 0.08);
        g.fillStyle = pal.hillFar;
        g.fillRect(bx, H * 0.80 - bh, bw - 2, bh);
      }
      drawHorizonWater(g, H * 0.80, pal, W, H);
      const hor = H * 0.80, topY = hor - H * 0.17, p1x = W * 0.26, p2x = W * 0.74, pw = u * 0.022;
      g.fillStyle = pal.hillNear; g.strokeStyle = pal.hillNear;
      g.fillRect(0, hor - H * 0.036, W, H * 0.015);
      // 门字形主桥塔
      [p1x, p2x].forEach((px) => {
        g.fillRect(px - pw * 0.8, topY, pw * 0.55, hor - topY + 4);
        g.fillRect(px + pw * 0.25, topY, pw * 0.55, hor - topY + 4);
        g.fillRect(px - pw * 0.8, topY + pw * 0.8, pw * 1.6, pw * 0.45);
      });
      // 主缆与密排竖吊索
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(0, hor - H * 0.032);
      g.quadraticCurveTo(p1x * 0.5, hor - H * 0.04, p1x, topY);
      g.quadraticCurveTo(W * 0.5, hor - H * 0.04, p2x, topY);
      g.quadraticCurveTo((p2x + W) * 0.5, hor - H * 0.04, W, hor - H * 0.032);
      g.stroke();

      g.lineWidth = 1;
      for (let x = p1x + 16; x < p2x; x += 18) {
        const t = (x - p1x) / (p2x - p1x);
        const cy = (1 - t) * (1 - t) * topY + 2 * (1 - t) * t * (hor - H * 0.04) + t * t * topY;
        g.beginPath(); g.moveTo(x, cy); g.lineTo(x, hor - H * 0.036); g.stroke();
      }
      // 桥面路灯与水面倒影
      g.fillStyle = `rgba(${pal.warmRGB}, 0.85)`;
      for (let x = W * 0.06; x < W * 0.95; x += 36) {
        g.fillRect(x - 1, hor - H * 0.042, 2.5, 2.5);
        g.fillStyle = `rgba(${pal.warmRGB}, 0.16)`;
        g.fillRect(x - 1, hor + 8, 2.5, 26);
        g.fillStyle = `rgba(${pal.warmRGB}, 0.85)`;
      }
      break;
    }
  }
}

// 绘制关卡完整星图画面（已去掉外围圆环，放大星区占比，区分形象与连线配色）
function drawDefaultLevelPattern(g, lv, W, H) {
  g.save();
  const pal = (gameMode === 'infinite') ? BG_ZODIAC_PALETTES.infinite : BG_ZODIAC_PALETTES.classic;
  const idx = Math.max(0, Math.min(11, currentBgSceneIdx | 0));

  // 1. 深邃夜空渐变
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.58, pal.skyMid);
  sky.addColorStop(1, pal.skyHor);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // 2. 放大星座星区占比，使其几乎铺满天幕中上部
  const cx = W * 0.50;
  const cy = H * 0.42;
  const s = Math.min(W * 0.46, H * 0.47);

  // 3. 柔和斜向银河星云辉光（无圆环）
  const neb = g.createRadialGradient(cx, cy, 0, cx, cy, s * 1.45);
  neb.addColorStop(0, `rgba(${pal.glowRGB}, 0.18)`);
  neb.addColorStop(0.55, `rgba(${pal.glowRGB}, 0.07)`);
  neb.addColorStop(1, `rgba(${pal.glowRGB}, 0)`);
  g.fillStyle = neb;
  g.fillRect(0, 0, W, H);

  // 4. 背景深空繁星（含少量微弱十字星）
  for (let i = 0; i < 72; i++) {
    const sx = bgRand(i * 4 + 1, idx + 5) * W;
    const sy = bgRand(i * 4 + 2, idx + 5) * H * 0.78;
    const sr = 0.8 + bgRand(i * 4 + 3, idx + 5) * 1.5;
    const sa = 0.16 + bgRand(i * 4 + 4, idx + 5) * 0.44;
    g.fillStyle = `rgba(${pal.starRGB}, ${sa})`;
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
  }

  // 5. 精细星座形象轮廓（翡翠绿/深海蓝填充 + 淡金/紫蓝描边，和银白星线鲜明区分）
  drawZodiacFigure(g, idx, cx, cy, s, pal);

  // 6. 星座星官连线与主星光芒
  drawZodiacConstellation(g, idx, cx, cy, s, pal);

  // 7. 精细底部景物剪影
  drawHorizonLandscape(g, idx, lv, pal, W, H);

  // 8. 轻微边缘暗角
  const vig = g.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.36, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);

  g.restore();
}

// 加载指定关卡背景（经典模式按关序；无限模式每关随机且不连号）
function loadLevelBg(lv) {
  currentBgLevel = (typeof lv === 'number') ? lv : level;
  hasCustomBgImage = false;
  if (gameMode === 'infinite') {
    let nextIdx = Math.floor(Math.random() * 12);
    if (nextIdx === lastInfBgIdx) {
      nextIdx = (nextIdx + 1 + Math.floor(Math.random() * 11)) % 12;
    }
    currentBgSceneIdx = nextIdx;
    lastInfBgIdx = nextIdx;
  } else {
    currentBgSceneIdx = Math.max(0, currentBgLevel | 0) % 11;
  }
  bgCanvas.width = 1;
  bgCanvas.height = 1;
  scaledBgKey = '';
}

// 按当前棋盘宽高与屏幕 DPR 缓存一份高清背景图（兼容TV版与iPad版）
function ensureScaledBg() {
  const boardW = cols * tileW;
  const boardH = rows * tileH;
  const lv = (typeof currentBgLevel === 'number') ? currentBgLevel : level;
  const dpr = (typeof canvasDpr === 'number' && canvasDpr > 0) ? canvasDpr : 1;
  const bgKey = `${gameMode}_${lv}_${currentBgSceneIdx}_${boardW}_${boardH}_${dpr}_${hasCustomBgImage ? 1 : 0}`;
  if (scaledBgKey !== bgKey && boardW > 0 && boardH > 0) {
    scaledBgCanvas.width = Math.round(boardW * dpr);
    scaledBgCanvas.height = Math.round(boardH * dpr);
    const ctx = scaledBgCanvas.getContext('2d');
    // 将逻辑坐标映射为 Retina 物理像素，使 iPad 上的星图线与剪影达到 2x 视网膜级锐利度
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (hasCustomBgImage && bgCanvas.width > 1) {
      const scale = Math.max(boardW / bgCanvas.width, boardH / bgCanvas.height);
      const sw = boardW / scale, sh = boardH / scale;
      const sx = (bgCanvas.width - sw) * 0.5, sy = (bgCanvas.height - sh) * 0.5;
      ctx.drawImage(bgCanvas, sx, sy, sw, sh, 0, 0, boardW, boardH);
    } else {
      drawDefaultLevelPattern(ctx, lv, boardW, boardH);
    }
    scaledBgKey = bgKey;
  }
  return { boardW, boardH };
}
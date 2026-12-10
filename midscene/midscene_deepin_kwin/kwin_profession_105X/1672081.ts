/**
 * 用例 PMSID: 1672081
 * 用例标题: 鼠标拖拽工作区回弹动效
 * 生成时间: 2026-09-10
 * 用例编写人: UT004667（高帅帅）
 */

describe('1672081-鼠标拖拽工作区回弹动效', () => {
  beforeAll(async ({ device, uos }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672081-鼠标拖拽工作区回弹动效', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 动态等待：轮询条件成立返回 true，超时返回 false（不抛错）
    const waitFor = async (cond, timeoutMs = 20000, intervalMs = 500) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (await cond()) return true;
        await sleep(intervalMs);
      }
      return false;
    };

    // 动态等待：轮询条件成立，超时抛错
    const waitRequired = async (cond, desc, timeoutMs = 20000, intervalMs = 500) => {
      if (!(await waitFor(cond, timeoutMs, intervalMs))) {
        throw new Error(`${desc}：等待超时（${timeoutMs}ms）`);
      }
    };

    // 动态获取当前屏幕分辨率（供 ffmpeg 截图与屏幕边缘坐标计算）
    const screenSize = async () => {
      const r = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
      const m = r.stdout.match(/(\d{3,5})x(\d{3,5})/);
      if (!m) return { w: 1920, h: 1080 };
      return { w: parseInt(m[1]), h: parseInt(m[2]) };
    };
    const { w: SW, h: SH } = await screenSize();
    console.log(`屏幕分辨率: ${SW}x${SH}`);

    // 全屏截图（证据留存，分辨率自适应）
    const snap = async (p) => {
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${p}`);
    };

    // 当前工作区数量（wmctrl -d 行数，确定性权威，最大 6 个）
    const workspaceCount = async () => {
      const r = await system.exec('wmctrl -d | wc -l');
      return parseInt(r.stdout.trim(), 10);
    };

    // 判断是否处于多任务视图（qdbus activeEffects 含 multitaskview，确定性）
    const inMultitaskView = async () => {
      const r = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects');
      return r.stdout.includes('multitaskview');
    };

    // 确定性进入多任务视图：Esc 清残留 + xdotool Super+S，qdbus 确认（最多重试4次）
    const enterMultitask = async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        await system.exec('xdotool key --clearmodifiers Escape');
        await waitFor(async () => !(await inMultitaskView()), 4000);
        await system.exec('xdotool key --clearmodifiers super+s');
        if (await waitFor(inMultitaskView, 8000)) return;
      }
      throw new Error('前置条件失败：未能进入多任务视图（qdbus activeEffects 未含 multitaskview）');
    };

    // 截图 + find_targets.js 像素定位多任务视图顶部工作区缩略图卡：
    // wsCards 只识别亮色卡（v>=140），空工作区卡为暗色会漏检，故合并 anyCards（含暗色带兜底）
    // 顶部区域还混有"当前激活窗口大预览卡/右侧大亮块"，需以 ws2 的 y 为行锚过滤其它行的亮块，
    // 再按 x 聚类去重、升序排序；拖拽目标取其中尺寸最小的紧凑卡（工作区缩略图，宽度明显小于屏宽一半）。
    const locateWsCards = async () => {
      const dep = await system.exec('test -f /home/uos/find_targets.js && echo OK');
      if (dep.stdout.trim() !== 'OK') throw new Error('缺少运行依赖 /home/uos/find_targets.js');
      const shot = '/tmp/1672081_shot.png';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${shot}`);
      const r = await system.exec(`node /home/uos/find_targets.js ${shot}`);
      const out = r.stdout.trim();
      const start = out.indexOf('{');
      const end = out.lastIndexOf('}');
      if (start < 0 || end <= start) throw new Error('find_targets.js 输出无法解析');
      const parsed = JSON.parse(out.substring(start, end + 1));
      // 行锚：以权威 ws2（工作区条）的 y 为准，识别不到则用任意工作区卡的顶部 y
      const ws2 = parsed.ws2;
      const wsList = parsed.wsCards || [];
      const anyList = parsed.anyCards || [];
      const rowY = ws2 ? ws2.y : (wsList.length > 0 ? wsList[0].y : (anyList.length > 0 ? anyList[0].y : 0));
      if (rowY <= 0) return [];
      const merged = [];
      const pushRowCard = (c) => {
        if (Math.abs(c.y - rowY) > Math.max(40, SW * 0.02)) return; // 仅保留工作区条所在行的候选
        if (c.h < Math.max(30, SH * 0.03)) return; // 丢弃过小的噪声块（如右上角细条）
        const hit = merged.find(m => Math.abs(m.x - c.x) < 60);
        if (!hit) merged.push({ x: c.x, y: c.y, w: c.w, h: c.h });
        else if (c.w * c.h > hit.w * hit.h) Object.assign(hit, { x: c.x, y: c.y, w: c.w, h: c.h });
      };
      wsList.forEach(pushRowCard);
      anyList.forEach(pushRowCard);
      merged.sort((a, b) => a.x - b.x);
      return merged;
    };

    // 动态等待顶部工作区卡数量达到期望（多任务视图渲染完成 + 像素定位稳定，轮询代替硬等待）
    const waitWsCards = async (expected, desc, timeoutMs = 20000) => {
      const deadline = Date.now() + timeoutMs;
      let cards = [];
      while (Date.now() < deadline) {
        if (!(await inMultitaskView())) {
          await enterMultitask();
        }
        cards = await locateWsCards();
        if (cards.length >= expected) return cards;
        console.log(`${desc}：当前识别到 ${cards.length} 个工作区卡，期望 >=${expected}，继续等待`);
        await sleep(1200);
      }
      const lastCards = await locateWsCards();
      throw new Error(`${desc}：多任务视图顶部工作区卡数量未达到期望 ${expected}，实际=${lastCards.length}`);
    };

    // xdotool 增量拖拽：分步移动模拟真实拖拽（步进间隔为输入节奏，非状态同步）
    const dragCard = async (start, end, steps = 30) => {
      await system.exec(`xdotool mousemove ${start.x} ${start.y}`);
      await sleep(300);
      await system.exec('xdotool mousedown 1');
      await sleep(400);
      for (let i = 1; i <= steps; i++) {
        const cx = Math.round(start.x + (end.x - start.x) * i / steps);
        const cy = Math.round(start.y + (end.y - start.y) * i / steps);
        await system.exec(`xdotool mousemove ${cx} ${cy}`);
        await sleep(50);
      }
      await sleep(600);
      await system.exec('xdotool mouseup 1');
    };

    // ===== 前置条件：关闭 setWindowEffect 遗留的控制中心窗口 =====
    // 说明：beforeAll 的 uos.setWindowEffect 会打开 dde-control-center（个性化/窗口效果页）
    // 且不会自动关闭，该窗口会遮挡多任务视图，导致 AI 断言/像素定位误判为"未进入多任务视图"。
    // 对齐 1671977 的成熟写法，进入多任务视图前先强制关闭。
    console.log('前置条件：关闭控制中心残留窗口');
    await system.exec('pkill -f "[d]de-control-center" 2>/dev/null || true');
    await waitRequired(async () => {
      const r = await system.exec('pgrep -f "[d]de-control-center" || true');
      return r.stdout.trim() === '';
    }, '前置条件：控制中心进程退出');

    // ===== 前置条件：工作区数量调整为3个 =====
    console.log('前置条件：工作区数量调整为3个');
    await system.exec('wmctrl -n 3');
    await waitRequired(async () => (await workspaceCount()) === 3, '前置条件失败：工作区数量应为3', 15000, 800);
    console.log(`前置条件确认：工作区数量=${await workspaceCount()}`);
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();

    // 从识别到的工作区卡中挑出紧凑小卡作为拖拽目标（工作区缩略图宽度明显小于屏宽一半，
    // 屏蔽顶部区域的窗口大预览卡/右侧大亮块）；前置 wmctrl 已确定工作区数量=3
    const pickCompactCard = (cards) => {
      const compact = cards.filter(c => c.w <= Math.round(SW * 0.30) && c.w >= Math.round(SW * 0.05));
      const pool = compact.length > 0 ? compact : cards;
      return pool.reduce((a, b) => (b.w * b.h < a.w * a.h ? b : a));
    };

    // 动态等待工作区卡位置收敛：拖拽松开后卡片存在回弹动画，需等 x/y 连续两次一致才算稳定，避免动画中途采样误判偏移
    const waitStableCard = async (desc, timeoutMs = 25000) => {
      const deadline = Date.now() + timeoutMs;
      let prev = null;
      while (Date.now() < deadline) {
        const c = pickCompactCard(await waitWsCards(1, desc));
        if (prev && Math.abs(c.x - prev.x) <= 3 && Math.abs(c.y - prev.y) <= 3) {
          return c;
        }
        prev = c;
        await sleep(800);
      }
      throw new Error(`${desc}：工作区卡位置未收敛稳定（回弹动画超时）`);
    };

    // ===== 前置条件：进入多任务视图界面 =====
    console.log('前置条件：进入多任务视图界面');
    await enterMultitask();
    const cardsInit = await waitWsCards(1, '前置条件：工作区卡定位');
    await snap('/tmp/1672081_0_mtv3.png');
    const card = pickCompactCard(cardsInit);
    console.log(`前置条件确认：顶部识别到 ${cardsInit.length} 个工作区卡，拖拽目标卡中心=(${card.x},${card.y})，尺寸=${card.w}x${card.h}`);

    // ===== 步骤1：鼠标向左拖拽工作区卡（向屏幕左边缘方向拉一段），松开后回弹至原位置 =====
    console.log('步骤1：向左拖拽工作区卡，预期松开后回弹至原位置');
    const card1Before = pickCompactCard(await waitWsCards(1, '步骤1：拖拽前工作区卡定位'));
    const endLeft = { x: Math.max(Math.round(SW * 0.15), card1Before.x - Math.round(SW * 0.10)), y: card1Before.y };
    await dragCard({ x: card1Before.x, y: card1Before.y }, endLeft);
    const card1After = await waitStableCard('步骤1：回弹后工作区卡位置收敛');
    await snap('/tmp/1672081_1_ws1_left.png');
    const dx1 = Math.abs(card1After.x - card1Before.x);
    const dy1 = Math.abs(card1After.y - card1Before.y);
    console.log(`步骤1：拖拽前卡中心=(${card1Before.x},${card1Before.y})，拖拽后卡中心=(${card1After.x},${card1After.y})，偏移=(${dx1},${dy1})`);
    assertTrue(dx1 <= 10 && dy1 <= 40, `步骤1失败：工作区卡未回弹至原位置，偏移=(${dx1},${dy1})`);
    await agent.aiQuery('多任务视图顶部的工作区缩略图卡当前是否位于原位置？请简要描述（仅记录，不作判定）');
    console.log('步骤1通过：工作区卡向左拖拽后回弹至原位置');

    // ===== 步骤2：鼠标向右拖拽工作区卡（向屏幕右边缘方向），松开后回弹至原位置 =====
    console.log('步骤2：向右拖拽工作区卡，预期松开后回弹至原位置');
    const card2Before = pickCompactCard(await waitWsCards(1, '步骤2：拖拽前工作区卡定位'));
    const endRight = { x: Math.min(Math.round(SW * 0.85), card2Before.x + Math.round(SW * 0.10)), y: card2Before.y };
    await dragCard({ x: card2Before.x, y: card2Before.y }, endRight);
    const card2After = await waitStableCard('步骤2：回弹后工作区卡位置收敛');
    await snap('/tmp/1672081_2_ws3_right.png');
    const dx2 = Math.abs(card2After.x - card2Before.x);
    const dy2 = Math.abs(card2After.y - card2Before.y);
    console.log(`步骤2：拖拽前卡中心=(${card2Before.x},${card2Before.y})，拖拽后卡中心=(${card2After.x},${card2After.y})，偏移=(${dx2},${dy2})`);
    assertTrue(dx2 <= 10 && dy2 <= 40, `步骤2失败：工作区卡未回弹至原位置，偏移=(${dx2},${dy2})`);
    await agent.aiQuery('多任务视图顶部的工作区缩略图卡当前是否位于原位置？请简要描述（仅记录，不作判定）');
    console.log('步骤2通过：工作区卡向右拖拽后回弹至原位置');

    // ===== 环境收尾：退出多任务视图 =====
    await system.exec('xdotool key --clearmodifiers Escape');
    await waitRequired(async () => !(await inMultitaskView()), '环境收尾：退出多任务视图', 8000);

    console.log('1672081 全部步骤通过');
  }, {
    timeout: 600000,
    tags: ['1672081', 'level3', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll：清理测试套件');
    // 关闭 setWindowEffect 可能遗留的控制中心窗口
    await system.exec('pkill -f "[d]de-control-center" 2>/dev/null || true');
    // 退出残留的多任务视图状态（与超时中断时也执行）
    await system.exec('xdotool key --clearmodifiers Escape');
    // 还原工作区数量为 1 个并切回工作区 1 号（脚本曾 wmctrl -n 3）
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});

/**
 * 用例 PMSID: 1672055
 * 用例标题: 添加工作区
 * 生成时间: 2026-08-31
 * 用例编写人: UT004667（高帅帅）
 */

describe('1672055-添加工作区', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672055-添加工作区', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    // 动态等待：轮询条件成立返回 true，超时返回 false（不抛错）
    const waitFor = async (cond, timeoutMs = 20000, intervalMs = 800) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (await cond()) return true;
        await sleep(intervalMs);
      }
      return false;
    };
    // 辅助：动态获取当前屏幕分辨率（xrandr 主输出模式），供 ffmpeg 截图用
    const screenSize = async () => {
      const r = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
      const m = r.stdout.match(/(\d{3,5})x(\d{3,5})/);
      if (!m) return { w: 1920, h: 1080 };
      return { w: parseInt(m[1]), h: parseInt(m[2]) };
    };
    const { w: SW, h: SH } = await screenSize();
    console.log(`屏幕分辨率: ${SW}x${SH}`);

    // 全屏截图（仅作证据留存），分辨率自适应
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
    // 确定性进入/保持多任务视图：Esc 清残留 + xdotool Super+S 触发，用 qdbus 确认（最多重试4次）
    const enterMultitask = async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        await system.exec('xdotool key --clearmodifiers escape');
        await sleep(500);
        await system.exec('xdotool key --clearmodifiers super+s');
        await sleep(1500);
        if (await inMultitaskView()) return;
      }
      throw new Error('前置条件失败：未能进入多任务视图（qdbus activeEffects 未含 multitaskview）');
    };
    // 动态等待工作区数量变为期望值（点击/快捷键生效需要时间；超时抛错）
    const waitWorkspaceCount = async (expected, desc, timeoutMs = 15000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const c = await workspaceCount();
        if (c === expected) return c;
        await sleep(800);
      }
      throw new Error(`${desc}：工作区数量未达到期望值 ${expected}，实际=${await workspaceCount()}`);
    };
    // 动态等待当前工作区变为期望索引（新增工作区被选中生效需要时间；超时抛错）
    const waitCurrentWorkspace = async (expected, desc, timeoutMs = 15000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const idx = await currentWorkspace();
        if (idx === expected) return idx;
        await sleep(800);
      }
      throw new Error(`${desc}：当前工作区未切换为期望索引 ${expected}，实际=${await currentWorkspace()}`);
    };
    // 终端窗口所在工作区索引（wmctrl -l 第2列，0 起），未找到返回 -1
    const terminalWorkspace = async () => {
      const r = await system.exec('wmctrl -l');
      const line = r.stdout.split('\n').find(l => l.includes('终端'));
      if (!line) return -1;
      return parseInt(line.trim().split(/\s+/)[1], 10);
    };
    // 当前工作区索引（wmctrl -d 带 * 行的首列，0 起）
    const currentWorkspace = async () => {
      const r = await system.exec('wmctrl -d');
      const line = r.stdout.split('\n').find(l => l.includes('*'));
      if (!line) return -1;
      return parseInt(line.trim().split(/\s+/)[0], 10);
    };
    // 动态等待终端窗口所在工作区变为期望索引（拖拽生效需要时间；超时抛错）
    const waitTerminalWorkspace = async (expected, desc, timeoutMs = 20000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const idx = await terminalWorkspace();
        if (idx === expected) return idx;
        await sleep(800);
      }
      throw new Error(`${desc}：终端窗口工作区未变为期望索引 ${expected}，实际=${await terminalWorkspace()}`);
    };
    // 截图 + find_targets.js 像素定位多任务视图顶部工作区缩略图卡（含暗色兜底），按 x 升序返回
    const locateWsCards = async () => {
      const dep = await system.exec('test -f /home/uos/find_targets.js && echo OK');
      if (dep.stdout.trim() !== 'OK') throw new Error('缺少运行依赖 /home/uos/find_targets.js');
      const shot = '/tmp/1672055_ws.png';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${shot}`);
      const r = await system.exec(`node /home/uos/find_targets.js ${shot}`);
      const out = r.stdout.trim();
      const start = out.indexOf('{');
      const end = out.lastIndexOf('}');
      if (start < 0 || end <= start) throw new Error('find_targets.js 输出无法解析');
      const parsed = JSON.parse(out.substring(start, end + 1));
      const ws2 = parsed.ws2;
      const wsList = parsed.wsCards || [];
      const anyList = parsed.anyCards || [];
      const rowY = ws2 ? ws2.y : (wsList.length > 0 ? wsList[0].y : (anyList.length > 0 ? anyList[0].y : 0));
      if (rowY <= 0) return [];
      const merged = [];
      const pushRowCard = (c) => {
        if (Math.abs(c.y - rowY) > Math.max(40, SW * 0.02)) return;
        if (c.h < Math.max(30, SH * 0.03)) return;
        const hit = merged.find(m => Math.abs(m.x - c.x) < 60);
        if (!hit) merged.push({ x: c.x, y: c.y, w: c.w, h: c.h });
        else if (c.w * c.h > hit.w * hit.h) Object.assign(hit, { x: c.x, y: c.y, w: c.w, h: c.h });
      };
      wsList.forEach(pushRowCard);
      anyList.forEach(pushRowCard);
      merged.sort((a, b) => a.x - b.x);
      return merged;
    };

    // 前置条件：将工作区数量调整为3个（wmctrl 确定性强制），桌面打开终端窗口，再进入多任务视图
    console.log('前置条件：关闭 setWindowEffect 遗留的控制中心窗口（该窗口会干扰启动器打开终端）');
    await system.exec('pkill -f "[d]de-control-center" 2>/dev/null || true');
    const ccOk = await waitFor(async () => {
      const r = await system.exec('pgrep -f "[d]de-control-center" || true');
      return r.stdout.trim() === '';
    }, 20000, 800);
    assertTrue(ccOk, '前置条件失败：控制中心进程退出超时');
    console.log('前置条件：工作区数量调整为3个');
    await system.exec('wmctrl -n 3');
    await waitWorkspaceCount(3, '前置条件：工作区数量调整');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await sleep(800);

    // 桌面打开终端窗口，作为后续拖拽的窗口
    console.log('前置条件：打开终端窗口');
    await uos.openApp("终端", 1000, 30000);
    await agent.aiWaitFor("桌面上显示终端窗口");

    // 重新进入多任务视图
    await enterMultitask();
    await snap('/tmp/1672055_0_mtv3.png');

    // ===== 步骤1：点击右上角添加工作区"加号"按钮，增加一个工作区 =====
    console.log('步骤1：点击右上角添加工作区加号按钮，预期工作区数量由3变为4');
    const cntBefore1 = await workspaceCount();
    console.log(`步骤1：点击前工作区数量=${cntBefore1}（应为3）`);
    for (let attempt = 1; attempt <= 3; attempt++) {
      await agent.aiTap("右上角添加工作区按钮加号");
      await sleep(1500);
      const c = await workspaceCount();
      console.log(`步骤1：第${attempt}次点击加号后工作区数量=${c}`);
      if (c === cntBefore1 + 1) break;
    }
    await waitWorkspaceCount(cntBefore1 + 1, '步骤1：点击加号后工作区数量');
    assertTrue((await workspaceCount()) === cntBefore1 + 1, `步骤1失败：点击加号后工作区数量未增加，应为${cntBefore1 + 1}`);
    // 新增工作区在 KWin 多任务视图中被选中即为当前工作区，用 wmctrl 确定性确认（动态等待选中生效）
    await waitCurrentWorkspace(cntBefore1, '步骤1：新增工作区被选中为当前工作区');
    assertTrue((await currentWorkspace()) === cntBefore1, `步骤1失败：新增工作区应为当前工作区（索引${cntBefore1}），实际=${await currentWorkspace()}`);
    await snap('/tmp/1672055_1_ws4.png');
    console.log('步骤1通过：通过点击加号新增一个工作区');

    // ===== 步骤2：鼠标拖拽终端窗口缩略图至屏幕右上角工作区位置，新增工作区 =====
    console.log('步骤2：拖拽终端窗口缩略图至条带右端，新增一个工作区并使终端窗口移入新工作区');
    const cntBefore2 = await workspaceCount();
    const termWsBefore2 = await terminalWorkspace();
    console.log(`步骤2：拖拽前工作区数量=${cntBefore2}，终端窗口所在工作区=${termWsBefore2}`);
    // 加号按钮位置（aiLocate 的 center 为屏幕像素坐标）
    const plus = await agent.aiLocate("屏幕右上角添加工作区的加号按钮");
    const plusCenter = { x: Math.round(plus.center[0]), y: Math.round(plus.center[1]) };
    console.log('步骤2：加号按钮定位=', JSON.stringify(plusCenter));
    // 定位终端窗口缩略图卡片：先切到终端所在工作区，并在多任务视图中确认终端为主区域大卡片
    const locateTermCard = async () => {
      await system.exec(`wmctrl -s ${termWsBefore2}`);
      await sleep(800);
      if (!(await inMultitaskView())) { await system.exec('xdotool key --clearmodifiers super+s'); await sleep(1800); }
      const card = await agent.aiLocate("多任务视图中部主区域中的终端窗口大卡片（深色命令行界面）");
      let s = { x: Math.round(card.center[0]), y: Math.round(card.center[1]) };
      if (s.y < 170 || s.y > SH - 120) s = { x: Math.round(SW / 2), y: Math.round(SH * 0.55) };
      return s;
    };
    // 拖拽助手：分步移动（步进间隔为输入节奏）后松开
    const dragTo = async (start, end) => {
      await system.exec(`xdotool mousemove ${start.x} ${start.y}`);
      await sleep(400);
      await system.exec('xdotool mousedown 1');
      await sleep(250);
      const dsteps = 30;
      for (let k = 1; k <= dsteps; k++) {
        const cx = Math.round(start.x + (end.x - start.x) * k / dsteps);
        const cy = Math.round(start.y + (end.y - start.y) * k / dsteps);
        await system.exec(`xdotool mousemove ${cx} ${cy}`);
        await sleep(50);
      }
      await sleep(500);
      await system.exec(`xdotool mousemove ${end.x} ${end.y}`);
      await sleep(800);
      await system.exec('xdotool mouseup 1');
      await sleep(1500);
    };
    // 阶段A：拖终端卡到加号 → 新增工作区。说明：拖到加号只会新建工作区、不会把窗口移入新工作区，
    // 故拆成两阶段：先拖到加号新建工作区，再把终端卡拖到新工作区缩略图卡上完成迁移。
    let src = await locateTermCard();
    console.log('步骤2：终端卡片拖拽起点=', JSON.stringify(src));
    for (let attempt = 1; attempt <= 3; attempt++) {
      console.log(`步骤2：阶段A 第${attempt}次拖拽（到加号）`);
      await dragTo(src, plusCenter);
      const c = await workspaceCount();
      console.log(`步骤2：阶段A 拖拽后工作区数量=${c}（期望=${cntBefore2 + 1}）`);
      if (c === cntBefore2 + 1) break;
      // 未新增则退出多任务视图并重新进入，重新定位卡片后重试
      await system.exec('xdotool key --clearmodifiers Escape');
      await sleep(800);
      await enterMultitask();
      await sleep(800);
      src = await locateTermCard();
    }
    await waitWorkspaceCount(cntBefore2 + 1, '步骤2：阶段A 拖拽后工作区数量');
    // 阶段B：若阶段A 已顺带把终端移入新工作区则跳过；否则重新定位加号（新增工作区后加号右移），
    // 找出新工作区缩略图卡（条带最右侧、加号左侧），把终端卡拖到该卡上完成迁移。
    if ((await terminalWorkspace()) !== cntBefore2) {
      // 拖拽加号新建工作区后可能退出多任务视图，先确保仍处于多任务视图再定位卡片
      if (!(await inMultitaskView())) { await enterMultitask(); await sleep(800); }
      const pickNewWsCard = async () => {
        const plusNow = await agent.aiLocate("屏幕右上角添加工作区的加号按钮");
        const pc = { x: Math.round(plusNow.center[0]), y: Math.round(plusNow.center[1]) };
        const cards = await locateWsCards();
        if (cards.length === 0) throw new Error('步骤2失败：未定位到工作区条带卡片');
        const cand = cards.filter(c => Math.abs(c.x - pc.x) > Math.max(40, SW * 0.02) && Math.abs(c.y - pc.y) < Math.max(60, SH * 0.06));
        const target = cand.length > 0 ? cand[cand.length - 1] : cards[cards.length - 1];
        return { x: Math.round(target.x), y: Math.round(target.y) };
      };
      const newWsCenter = await pickNewWsCard();
      console.log('步骤2：新工作区卡中心=', JSON.stringify(newWsCenter));
      for (let attempt = 1; attempt <= 3; attempt++) {
        console.log(`步骤2：阶段B 第${attempt}次拖拽（到新工作区卡）`);
        src = await locateTermCard();
        await dragTo(src, newWsCenter);
        if (await terminalWorkspace() === cntBefore2) break;
      }
    }
    // 拖拽后工作区数量增加、终端窗口移入新增工作区、新增工作区成为当前工作区（wmctrl 确定性校验）
    assertTrue((await workspaceCount()) === cntBefore2 + 1, `步骤2失败：拖拽后工作区数量应为${cntBefore2 + 1}，实际=${await workspaceCount()}`);
    await waitTerminalWorkspace(cntBefore2, '步骤2：终端窗口移入新增工作区');
    assertTrue((await terminalWorkspace()) === cntBefore2, `步骤2失败：终端窗口应移到新增工作区${cntBefore2}，实际=${await terminalWorkspace()}`);
    await waitCurrentWorkspace(cntBefore2, '步骤2：新增工作区成为当前工作区');
    assertTrue((await currentWorkspace()) === cntBefore2, `步骤2失败：当前工作区应为新增工作区${cntBefore2}，实际=${await currentWorkspace()}`);
    await snap('/tmp/1672055_2_ws5.png');
    console.log('步骤2通过：拖拽终端缩略图成功新增工作区并将终端移入新工作区');

    // ===== 步骤3：键入快捷键 Alt+主键盘数字区"+"（Alt+=），增加一个工作区 =====
    console.log('步骤3：键入快捷键 Alt+主键盘数字区加号（Alt+=）增加一个工作区');
    const cntBefore3 = await workspaceCount();
    await system.exec('xdotool key --clearmodifiers alt+equal');
    await waitWorkspaceCount(cntBefore3 + 1, '步骤3：Alt+= 后工作区数量');
    assertTrue((await workspaceCount()) === cntBefore3 + 1, `步骤3失败：快捷键后工作区数量应为${cntBefore3 + 1}，实际=${await workspaceCount()}`);
    assertTrue((await currentWorkspace()) === cntBefore3, `步骤3失败：当前工作区应为新增工作区${cntBefore3}，实际=${await currentWorkspace()}`);
    await snap('/tmp/1672055_3_ws6.png');
    console.log('步骤3通过：通过 Alt+加号快捷键新增一个工作区');
  }, {
    timeout: 600000,
    tags: ['1672055', 'level1', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 关闭 setWindowEffect 可能遗留的控制中心窗口（勿在收尾再调 setWindowEffect，会重新打开它）
    await system.exec('pkill -f "[d]de-control-center" 2>/dev/null || true');
    // 关闭用例打开的终端窗口
    await system.exec('killall deepin-terminal 2>/dev/null || true');
    // 退出残留的多任务视图状态
    await system.exec('xdotool key --clearmodifiers escape');
    // 恢复工作区数量为 1 个并切回工作区 1 号（脚本曾将工作区调到 3 并两度新增工作区，必须还原，否则污染下一个用例）
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
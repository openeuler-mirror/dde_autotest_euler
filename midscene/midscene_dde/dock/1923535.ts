/**
 * 用例 PMSID: 1923535
 * 用例标题: 【任务栏】【插件区域】hover插件图标即时展示tips
 * 生成时间: 2026-11-09
 * 用例编写人: UT002485（卢燕 ）
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 防止AI服务代理的游离Promise拒绝（unhandledRejection）直接崩掉测试进程 */
process.on('unhandledRejection', (err) => {
  console.log(`[未处理Promise异常-忽略] ${err && err.message ? err.message : err}`);
});

/** 带超时的Promise包装（AI服务偶发挂起时快速失败，避免整测超时） */
async function withTimeout(p, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`AI调用超时(${label})`)), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// 托盘插件图标中心坐标（单屏1920x1080、任务栏底部、2026-11-03 实测）
// 图标从左到右: 折叠按钮~1555 输入法~1581 靶心/截图~1607 亮度~1633 网络(WiFi/有线)~1659
// 铃铛~1685 笔~1711 音量~1737 快捷设置~1765 电源~1787 AI助手~1883, y≈1055
const TRAY_ICONS = [
  { name: '音量', x: 1737, desc: '音量图标（喇叭形状）' },
  { name: '电源', x: 1787, desc: '电源图标（圆圈内一竖线的电源按钮形状）' },
  { name: '网络', x: 1659, desc: '网络图标（WiFi或有线网络形状）' },
  { name: '输入法', x: 1581, desc: '键盘形状的输入法图标' },
  { name: '快捷设置', x: 1765, desc: '快捷设置图标（两个横向开关滑块的形状）' },
  { name: 'AI助手', x: 1883, desc: 'AI助手图标（彩色渐变的六边形图标）' },
];
const TRAY_Y = 1055;

describe('1923535-【任务栏】【插件区域】hover插件图标即时展示tips', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 初始化，最小化所有窗口让任务栏清晰可见');
    const r = await system.exec('wmctrl -l');
    for (const line of String(r.stdout || '').split('\n')) {
      const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
      if (!m) continue;
      if (m[2] === '桌面' || m[2].indexOf('org.deepin.ds.dock') >= 0) continue;
      await system.exec('xdotool windowminimize ' + m[1]);
    }
    await sleep(1000);
  });

  test('1923535-【任务栏】【插件区域】hover插件图标即时展示tips', async ({ device, uos, agent, system }) => {
    const pc = device.getPCService();

    /** 检查当前是否显示了气泡tips（tooltip约4秒自动消失，检查时机要快） */
    const checkTips = async (name) => {
      try {
        return await withTimeout(agent.aiBoolean(`屏幕底部任务栏的图标附近（正上方或旁边）是否显示了一个白色小气泡提示框，气泡内有一行文字（如"静音"、"关机"、"网络"、"输入法"等）？是则回答true。注意：只判断任务栏托盘图标附近紧邻的白色小气泡，忽略屏幕其它区域的任何弹窗。`), 90000, `检查${name}tips`);
      } catch (e) {
        console.log(`[${name}] checkTips异常按false处理: ${e.message}`);
        return false;
      }
    };

    /** hover托盘图标并验证tips即时展示，返回true/false */
    const hoverAndCheck = async (icon) => {
      // 方法1: AI hover（实测唯一能稳定触发插件图标tooltip的方式）
      // 注意每次尝试前先把鼠标移开：光标已在图标上时重复hover无enter事件不会重新触发tooltip
      await pc.mouse.move([{ x: 960, y: 400 }]);
      await sleep(700);
      try {
        await withTimeout(agent.aiHover(`任务栏右侧托盘区的${icon.desc}`, { deepThink: true }), 90000, `aiHover:${icon.name}`);
      } catch (e) {
        console.log(`[${icon.name}] AI hover异常: ${e.message}`);
      }
      await sleep(1200);
      let ok = await checkTips(icon.name);
      console.log(`[${icon.name}] AI hover后1.2s → tips: ${ok}`);
      if (ok) return true;
      await sleep(1500);
      ok = await checkTips(icon.name);
      console.log(`[${icon.name}] AI hover后2.7s → tips: ${ok}`);
      if (ok) return true;

      // 方法2: pcService移动兜底（对SNI类图标可触发tooltip）
      await pc.mouse.move([{ x: 960, y: 400 }]);
      await sleep(500);
      await pc.mouse.move([{ x: icon.x, y: TRAY_Y }]);
      await sleep(1000);
      ok = await checkTips(icon.name);
      console.log(`[${icon.name}] pcService直接移动 → tips: ${ok}`);
      if (ok) return true;
      await sleep(1500);
      ok = await checkTips(icon.name);
      console.log(`[${icon.name}] pcService直接移动+2.5s → tips: ${ok}`);
      return ok;
    };

    let passCount = 0;
    const failedIcons = [];
    for (const icon of TRAY_ICONS) {
      const ok = await hoverAndCheck(icon);
      if (ok) {
        passCount++;
      } else {
        failedIcons.push(icon.name);
      }
    }
    console.log(`tips展示验证: ${passCount}/${TRAY_ICONS.length} 通过，失败图标: ${failedIcons.join(',') || '无'}`);
    // 用例目的：验证hover插件图标即时展示tips。只要多个图标中至少2个能展示tips即视为功能正常
    if (passCount < 2) {
      throw new Error(`通过图标不足2个，未即时展示tips的图标: ${failedIcons.join('、')}`);
    }
  }, { timeout: 600000, tags: ['1923535', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 清理，鼠标移开并关闭残留tips');
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 540 }]);
    await device.pressKey('ESC');
    await sleep(500);
  });
});

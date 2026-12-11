/**
 * 用例 PMSID: 1672091
 * 用例标题: 【bug189347转】不同分辨率-"向上拖拽删除"文案
 * 生成时间: 2026-11-16
 * 用例编写人: UT000850(付亚红)
 * 前置条件: 桌面存在6个工作区，切换分辨率为最低值1024*768
 * 步骤:
 *   1. 进入多任务视图，向上拖拽任一工作区，查看"向上拖拽删除"文案
 *   2. 切换任意分辨率后重复步骤1
 * 预期: 文案与旁边工作区缩略图不重叠；宽度不足时文案不显示
 */

describe('1672091-不同分辨率-"向上拖拽删除"文案', () => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  let monitor = '';
  let defaultMode = '';
  let initialWorkspaceCount = 1;

  const currentMode = async system => {
    const result = await system.exec('xrandr --query | grep "\\*" | head -1 | awk \'{print $1}\'');
    return ((result.stdout || '').trim().match(/\d+x\d+/) || [''])[0];
  };

  const getModes = async system => {
    const result = await system.exec(
      `xrandr --query | grep -A 30 "^${monitor}" | grep -oE '^ +[0-9]+x[0-9]+' | awk '{print $1}'`,
    );
    return (result.stdout || '').split('\n').map(item => item.trim()).filter(item => /^\d+x\d+$/.test(item));
  };

  const getWorkspaceCount = async system => {
    const result = await system.exec('wmctrl -d | wc -l');
    return parseInt((result.stdout || '').trim(), 10);
  };

  const waitWorkspaceCount = async (system, expected, message) => {
    const deadline = Date.now() + 15000;
    let count = await getWorkspaceCount(system);
    while (Date.now() < deadline && count !== expected) {
      await wait(800);
      count = await getWorkspaceCount(system);
    }
    assertTrue(count === expected, `${message}，期望=${expected}，实际=${count}`);
  };

  const switchResolution = async (system, targetMode) => {
    await system.exec(`xrandr --output ${monitor} --mode ${targetMode}`);
    await wait(3000);
    const actualMode = await currentMode(system);
    assertTrue(actualMode === targetMode, `分辨率切换失败，期望=${targetMode}，实际=${actualMode}`);
    console.log(`[1672091] 当前分辨率：${actualMode}`);
  };

  beforeAll(async ({ uos, system }) => {
    await uos.showDesktop();
    await uos.setWindowEffect('最佳视觉');
    const monitorResult = await system.exec('xrandr --query | grep " connected" | head -1 | awk \'{print $1}\'');
    monitor = (monitorResult.stdout || '').trim();
    defaultMode = await currentMode(system);
    initialWorkspaceCount = await getWorkspaceCount(system);
    assertTrue(!!monitor, `未获取到显示器名称：${monitorResult.stdout || monitorResult.stderr || ''}`);
    assertTrue(!!defaultMode, `未获取到默认分辨率：${defaultMode}`);
    console.log(`[1672091] 显示器=${monitor}，默认分辨率=${defaultMode}，初始工作区=${initialWorkspaceCount}`);
  });

  test('1672091-不同分辨率-"向上拖拽删除"文案', async ({ device, agent, uos, system }) => {
    const inMultitaskView = async () => {
      const result = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects');
      return (result.stdout || '').includes('multitaskview');
    };

    const enterMultitask = async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        await system.exec('xdotool key --clearmodifiers Escape');
        await wait(500);
        await system.exec('xdotool key --clearmodifiers super+s');
        await wait(1500);
        if (await inMultitaskView()) return;
      }
      throw new Error('未能进入多任务视图');
    };

    const screenSize = async () => {
      const result = await system.exec('xdotool getdisplaygeometry');
      const [width, height] = (result.stdout || '').trim().split(/\s+/).map(Number);
      assertTrue(
        Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0,
        `屏幕尺寸读取失败：${result.stdout || result.stderr || ''}`,
      );
      return { width, height };
    };

    const snap = async path => {
      const result = await system.exec("xrandr --query | grep '\\*' | head -1 | awk '{print $1}'");
      const size = ((result.stdout || '').trim().match(/\d+x\d+/) || [''])[0];
      assertTrue(!!size, `截图前读取分辨率失败：${result.stdout || result.stderr || ''}`);
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 ${path}`);
    };

    const psnr = async (first, second) => {
      const result = await system.exec(`ffmpeg -y -i ${first} -i ${second} -filter_complex psnr -f null - 2>&1`);
      const match = (result.stdout || '').match(/average:([0-9.]+)/);
      return match ? parseFloat(match[1]) : Infinity;
    };

    const assertNoOverlapDuringDrag = async resolution => {
      const { width, height } = await screenSize();
      const thumbnail = await agent.aiLocate('多任务视图顶部工作区条带中最左侧的工作区缩略图');
      const startX = Math.round(thumbnail.center[0]);
      const startY = Math.round(thumbnail.center[1]);
      assertTrue(
        startX > 0 && startX < width && startY > 0 && startY < height,
        `工作区缩略图定位超出屏幕：x=${startX}，y=${startY}，屏幕=${width}x${height}`,
      );
      const endY = 0;
      console.log(`[1672091] ${resolution} 拖拽起点=(${startX},${startY})，上拖目标y=${endY}`);

      await system.exec(`xdotool mousemove --sync ${startX} ${startY}`);
      await wait(500);
      await snap('/tmp/1672091_before_drag.png');
      await system.exec('xdotool mousedown 1');
      await wait(300);
      for (let step = 1; step <= 8; step++) {
        const currentY = Math.round(startY + (endY - startY) * step / 8);
        await system.exec(`xdotool mousemove --sync ${startX} ${currentY}`);
        if (step === 6) await snap('/tmp/1672091_during_drag.png');
        await wait(50);
      }
      await wait(1200);

      const dragPsnr = await psnr('/tmp/1672091_before_drag.png', '/tmp/1672091_during_drag.png');
      console.log(`[1672091] ${resolution} 拖拽态PSNR=${dragPsnr}`);
      assertTrue(dragPsnr < 45, `拖拽态未生效，画面无明显变化：PSNR=${dragPsnr}`);
      await agent.aiAssert('当前处于多任务视图，顶部展示工作区缩略图');

      let textRect = null;
      try {
        const text = await agent.aiLocate('“向上拖拽删除”文案');
        textRect = text.rect;
      } catch (error) {
        console.log(`[1672091] ${resolution} 未定位到“向上拖拽删除”文案，视为宽度不足不显示`);
      }

      if (textRect) {
        const adjacent = await agent.aiLocate('多任务视图顶部工作区条带中的第二个工作区缩略图');
        const adjacentRect = adjacent.rect;
        const isOverlap =
          textRect.left < adjacentRect.left + adjacentRect.width &&
          textRect.left + textRect.width > adjacentRect.left &&
          textRect.top < adjacentRect.top + adjacentRect.height &&
          textRect.top + textRect.height > adjacentRect.top;
        console.log(
          `[1672091] ${resolution} 文案rect=${JSON.stringify(textRect)}，相邻缩略图rect=${JSON.stringify(adjacentRect)}，重叠=${isOverlap}`,
        );
        assertFalse(
          isOverlap,
          `“向上拖拽删除”文案与旁边工作区缩略图重叠：文案=${JSON.stringify(textRect)}，缩略图=${JSON.stringify(adjacentRect)}`,
        );
      }

      for (let step = 14; step >= 0; step--) {
        const currentY = Math.round(startY + (endY - startY) * step / 15);
        await system.exec(`xdotool mousemove --sync ${startX} ${currentY}`);
        await wait(50);
      }
      await wait(500);
      await system.exec('xdotool mouseup 1');
      await wait(1200);
    };

    await system.exec('wmctrl -n 6');
    await waitWorkspaceCount(system, 6, '前置条件失败：工作区数量未设置为6');
    await system.exec('wmctrl -s 0');
    await uos.showDesktop();
    await wait(800);

    await switchResolution(system, '1024x768');
    await enterMultitask();
    await wait(1000);
    await assertNoOverlapDuringDrag('1024x768');
    await system.exec('xdotool key --clearmodifiers Escape');
    await wait(1000);
    await waitWorkspaceCount(system, 6, '低分辨率拖拽后工作区数量异常');

    const modes = await getModes(system);
    const otherModes = modes.filter(mode => mode !== '1024x768');
    const secondMode = otherModes.reduce((left, right) => {
      const [leftWidth, leftHeight] = left.split('x').map(Number);
      const [rightWidth, rightHeight] = right.split('x').map(Number);
      return rightWidth * rightHeight > leftWidth * leftHeight ? right : left;
    }, otherModes[0] || '');
    assertTrue(!!secondMode, `未找到可切换的第二个分辨率，可选=${modes.join(', ')}`);

    await switchResolution(system, secondMode);
    await enterMultitask();
    await wait(1000);
    await assertNoOverlapDuringDrag(secondMode);
    await system.exec('xdotool key --clearmodifiers Escape');
    await wait(1000);
    await waitWorkspaceCount(system, 6, '切换分辨率后拖拽工作区数量异常');
  }, { timeout: 600000, tags: ['1672091', 'level2', 'multi-task_view'] });

  afterEach(async ({ device, system }) => {
    await system.exec('xdotool mouseup 1 2>/dev/null || true');
    try {
      await device.releaseAllKeys();
    } catch (error) {
      console.log('释放按键失败：', error.message || error);
    }
  });

  afterAll(async ({ uos, agent, device, system }) => {
    try {
      await system.exec('xdotool key --clearmodifiers Escape');
      await system.exec('xdotool mouseup 1 2>/dev/null || true');
      if (monitor && defaultMode) {
        await system.exec(`xrandr --output ${monitor} --mode ${defaultMode}`);
        await wait(3000);
        const restoredMode = await currentMode(system);
        if (restoredMode !== defaultMode) {
          throw new Error(`分辨率还原失败，期望=${defaultMode}，实际=${restoredMode}`);
        }
        console.log(`[1672091] 分辨率已还原为 ${restoredMode}`);
      }
      await system.exec(`wmctrl -n ${initialWorkspaceCount} 2>/dev/null || true`);
      await system.exec('wmctrl -s 0 2>/dev/null || true');
      await uos.showDesktop();
      await uos.setWindowEffect('最佳视觉');
    } finally {
      await device.releaseAllKeys();
    }
  });
});

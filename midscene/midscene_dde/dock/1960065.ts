/**
 * 用例 PMSID: 1960065
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】打开多个应用，再调节任务栏高度到最大，应用图标大小更新变大
 * 生成时间: 2026-11-26
 * 用例编写人: UT003165(吴磊)
 *
 * 实现说明：
 *   1. 任务栏高度由 Dock1 D-Bus 的 WindowSizeEfficient/WindowSizeFashion 控制（37~100）；
 *   2. 应用图标大小用"图标像素带高度"量化：截取任务栏应用区域，逐行统计相邻像素灰度梯度，
 *      图标所在行的梯度显著高于纯背景行，据此求出图标带的上边界、下边界和高度。
 *      该方法不受任务栏半透明毛玻璃背景影响，实测 37/48/100 三档分别为 23/27/55px，单调递增；
 *   3. 断言用数值比较：最大高度下的图标带高度应明显大于默认高度下的值。
 */
describe('1960065-【任务栏】【应用区域】【应用图标拆分】打开多个应用，再调节任务栏高度到最大，应用图标大小更新变大', () => {
  // X11 命令所需的环境前缀
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
  // 用于构造"多个应用"的驻留应用
  const TARGET_APPS = ['dde-file-manager', 'deepin-system-monitor', 'deepin-terminal'];
  // 测量图标像素带时的裁剪宽度与横向起点（应用区域在任务栏左侧）
  const BAND_W = 1300;
  const BAND_X = 10;
  // 行梯度的判定比例：高于峰值该比例的行视为图标行
  const BAND_RATIO = 0.28;
  // 默认任务栏高度配置值（对应约 60px）
  const DEFAULT_SIZE = 48;
  // 最大任务栏高度配置值（对应约 125px）
  const MAX_SIZE = 100;

  let defaultBand = 0;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // 安装远端测量脚本：读取标准输入的灰度原始字节，输出图标带的上边界、下边界、高度
  async function installBandScript(system) {
    const lines = [
      'import sys',
      'W = int(sys.argv[1])',
      'H = int(sys.argv[2])',
      'data = sys.stdin.buffer.read()',
      'grads = []',
      'for y in range(H):',
      '    row = data[y * W:(y + 1) * W]',
      '    if len(row) < W:',
      '        break',
      '    s = 0',
      '    for i in range(W - 1):',
      '        s += abs(row[i + 1] - row[i])',
      '    grads.append(s / (W - 1))',
      'if not grads:',
      '    print(-1, -1, 0)',
      'else:',
      '    mx = max(grads)',
      '    band = [y for y, v in enumerate(grads) if v > mx * float(sys.argv[3])]',
      '    if band:',
      '        print(band[0], band[-1], band[-1] - band[0] + 1)',
      '    else:',
      '        print(-1, -1, 0)',
    ];
    await system.exec('rm -f /tmp/_band.py; true');
    for (const ln of lines) {
      const esc = ln.split("'").join("'\\''");
      await system.exec(`printf '%s\\n' '${esc}' >> /tmp/_band.py`);
    }
    console.log('  [band] 图标带测量脚本已就绪');
  }

  // 读取任务栏几何：wmctrl 输出列为 窗口ID 桌面 x y 宽 高 主机 标题
  async function getDockRect(system) {
    const r = await system.exec(`${DISP} wmctrl -l -G 2>/dev/null | grep "org.deepin.ds.dock" || true`);
    const m = String(r.stdout || '').trim().match(/^\S+\s+\S+\s+(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
    if (!m) return { x: -1, y: -1, width: -1, height: -1 };
    return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
  }

  // 设置任务栏高度：两个模式属性必须成对设置
  async function setDockHeight(system, size) {
    for (const prop of ['WindowSizeEfficient', 'WindowSizeFashion']) {
      await system.exec(`${DISP} busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 ${prop} u ${size} 2>/dev/null || true`);
    }
    await sleep(2500);
    console.log(`  [dock] 任务栏高度已设置为 ${size}`);
  }

  // 测量应用区域图标像素带的高度（像素）
  async function measureIconBand(system) {
    const rect = await getDockRect(system);
    if (rect.height <= 0) {
      console.log('  [band] 未读取到任务栏几何');
      return 0;
    }
    await system.exec(`${DISP} import -window root /tmp/_ic.png 2>/dev/null || true`);
    const r = await system.exec(`convert /tmp/_ic.png -crop ${BAND_W}x${rect.height}+${BAND_X}+${rect.y} +repage -colorspace gray -depth 8 gray:- 2>/dev/null | python3 /tmp/_band.py ${BAND_W} ${rect.height} ${BAND_RATIO} 2>/dev/null || true`);
    const parts = String(r.stdout || '').trim().split(/\s+/);
    const top = Number(parts[0]);
    const bottom = Number(parts[1]);
    const height = Number(parts[2]);
    console.log(`  [band] 任务栏高=${rect.height}px，图标带 ${top}..${bottom}，图标高度=${height}px`);
    return isNaN(height) ? 0 : height;
  }

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');

    // 前置1：准备图标带测量脚本
    console.log('1. beforeAll: 安装图标像素带测量脚本');
    await installBandScript(system);

    // 前置2：关闭已打开窗口，保证环境干净
    console.log('2. beforeAll: 关闭已打开窗口，清理环境');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk '$2==0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null || true`);
    await sleep(2500);

    // 前置3：打开多个应用，使应用区域出现多个应用图标
    console.log('3. beforeAll: 打开多个应用，构造多个应用图标');
    for (const app of TARGET_APPS) {
      await system.exec(`${DISP} setsid nohup ${app} >/dev/null 2>&1 </dev/null & sleep 5; true`);
      console.log(`  [open] 已启动 ${app}`);
    }
    await sleep(2500);

    // 前置4：恢复默认任务栏高度，作为对比基准
    console.log('4. beforeAll: 任务栏高度恢复默认值，作为对比基准');
    await setDockHeight(system, DEFAULT_SIZE);

    // 前置5：鼠标移开任务栏，避免悬停底色干扰图标测量
    console.log('5. beforeAll: 鼠标移开任务栏区域');
    await system.exec(`${DISP} xdotool mousemove 1280 700 || true`);
    await sleep(1500);

    console.log('========== beforeAll 完成 ==========');
  });

  test(
    '1960065-步骤1：打开多个应用后，默认高度下应用图标正常显示',
    async ({ system, agent }) => {
      console.log('========== 步骤1：默认高度下记录应用图标大小基准 ==========');

      // 步骤1-1：确认任务栏处于默认高度
      console.log('步骤1-1：确认任务栏处于默认高度');
      const rect = await getDockRect(system);
      assert.assertTrue(rect.height > 0, `任务栏应正常显示，实际高度 ${rect.height}`);
      console.log(`  [dock] 任务栏高度=${rect.height}px`);

      // 步骤1-2：视觉确认应用区域显示了多个应用图标
      console.log('步骤1-2：视觉确认应用区域显示多个应用图标');
      await agent.aiAssert('任务栏应用区域中显示了多个应用图标，图标排列整齐、完整可见');

      // 步骤1-3：测量并记录默认高度下的图标大小基准
      console.log('步骤1-3：测量默认高度下的应用图标像素高度，作为后续对比基准');
      defaultBand = await measureIconBand(system);
      assert.assertTrue(defaultBand > 0, `应能测出应用图标像素高度，实际 ${defaultBand}`);
      console.log(`  [base] 默认高度下图标高度基准=${defaultBand}px`);

      console.log('[OK] 步骤1完成：已记录默认高度下的图标大小基准');
    },
    600000,
    { tags: ['1960065', 'level1', 'dock'] },
  );

  test(
    '1960065-步骤2：任务栏高度调节到最大后，应用图标大小同步变大',
    async ({ system, agent }) => {
      console.log('========== 步骤2：任务栏高度调到最大，验证图标变大 ==========');

      // 步骤2-1：将任务栏高度调节到最大值
      console.log('步骤2-1：将任务栏高度调节到最大值');
      await setDockHeight(system, MAX_SIZE);
      const rect = await getDockRect(system);
      assert.assertTrue(rect.height > 0, `任务栏应正常显示，实际高度 ${rect.height}`);
      console.log(`  [dock] 调节后任务栏高度=${rect.height}px`);

      // 步骤2-2：视觉确认高度变大后图标依然完整显示、未被裁切
      console.log('步骤2-2：视觉确认高度变大后应用图标完整显示、未被裁切');
      await agent.aiAssert('任务栏较高，应用区域中的应用图标以大尺寸显示，图标完整可见且没有被裁切或压扁');

      // 步骤2-3：核心断言——图标像素高度应比默认高度时明显变大
      console.log('步骤2-3：测量最大高度下的图标像素高度，与基准比较');
      const maxBand = await measureIconBand(system);
      console.log(`  [assert] 图标高度 ${defaultBand}px -> ${maxBand}px`);
      assert.assertTrue(maxBand > 0, `应能测出最大高度下的图标像素高度，实际 ${maxBand}`);
      assert.assertTrue(
        maxBand > defaultBand,
        `任务栏调到最大高度后应用图标应变大，实际 ${defaultBand}px -> ${maxBand}px`,
      );

      console.log('[OK] 步骤2完成：任务栏最大高度下应用图标同步变大');
    },
    600000,
    { tags: ['1960065', 'level2', 'dock'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');

    // 恢复1：任务栏高度恢复默认值
    console.log('1. afterAll: 任务栏高度恢复默认值');
    await setDockHeight(system, DEFAULT_SIZE);

    // 恢复2：关闭用例打开的应用窗口
    console.log('2. afterAll: 关闭用例打开的应用窗口');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk '$2==0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null || true`);
    await sleep(2000);

    // 恢复3：回到桌面
    console.log('3. afterAll: 回到桌面，恢复任务栏正常显示');
    await uos.showDesktop();
    await sleep(1500);

    console.log('========== afterAll 完成，环境已恢复 ==========');
  });
});

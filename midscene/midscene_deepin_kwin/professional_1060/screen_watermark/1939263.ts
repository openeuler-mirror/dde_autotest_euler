/**
 * 用例 PMSID: 1939263
 * 用例标题:  水印置顶显示-3D特效模式-切换工作区（super+数字键） 
 * 生成时间: 2026-08-04
 * 用例编写人: UT003620（孙翠）
 */

describe('1939263- 水印置顶显示-3D特效模式-切换工作区（super+数字键）', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");

    const password = process.env.TEST_PASSWORD;

    // 前置1：安装 qdbus-qt6
    const result1 = await system.exec(`echo "${password}" | sudo -S apt install -y qdbus-qt6`, 180000);
    assertTrue(result1.success, `安装qdbus-qt6失败: ${result1.stderr}`);

    // 前置2：修改水印白名单配置，添加 qdbus 和 python3.12
    await system.exec('mkdir -p ~/.config');
    await system.exec(`
    if [ ! -f ~/.config/kwatermark ]; then
    cat > ~/.config/kwatermark << 'EOF'
    [whitelist]
    names=kwin_x11 kwin_wayland dcmc-session dcmc-guard udcp-backup-restore
    EOF
    fi
    `);
    // 强制写入包含 qdbus 和 python3.12 的白名单
    await system.exec(`cat > ~/.config/kwatermark << 'EOF'
    [whitelist]
    names=kwin_x11 kwin_wayland dcmc-session dcmc-guard udcp-backup-restore qdbus python3.12
    EOF
    `);
    const configResult = await system.exec('cat ~/.config/kwatermark');
    console.log('水印配置内容:', configResult.stdout);
    assertTrue(configResult.stdout.includes('qdbus'), '白名单配置应包含qdbus');
    assertTrue(configResult.stdout.includes('python3.12'), '白名单配置应包含python3.12');

  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1939263- 水印置顶显示-3D特效模式-切换工作区（super+数字键） ', async ({ device, agent, uos, system }) => {
    // 步骤1：打开文管和终端，打开水印
    console.log('步骤1：打开文管和终端');
    await uos.openApp("文件管理器");
    await uos.openApp("终端");
    // 打开水印
    await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"font_size":20,"font_color":"#ff0000","font_name":"CESI黑体","font_outline":true,"transparency":50,"density_grade":10,"format":1,"rotation_angle":-30,"username_display":{"status":true,"content":"uos","index":1},"custom_display":{"content":"水印测试","index":2}}'`);

    // 期望：屏幕显示水印
    await agent.aiWaitFor('屏幕显示水印内容');
    await agent.aiAssert('屏幕显示水印，包含文字"uos"', '水印未正确显示');

    // 步骤2：打开多任务视图，屏幕水印在顶层显示
    console.log("步骤2：打开多任务视图，屏幕水印在顶层显示");
    await device.keyDown("super");
    await device.pressKey("s");
    await agent.aiAssert('屏幕上分布着红色的"uos"水印文字，水印与窗口内容相互叠加', '水印未正确显示');

    // 步骤3：新增6个视图，屏幕水印在顶层显示
    console.log("步骤3：新增6个视图，屏幕水印在顶层显示");
    for (let i = 0; i < 6; i++) {
      const noPlus = await agent.aiBoolean('屏幕右上角没有新增工作区的+号按钮');
      const has6Workspaces = await agent.aiBoolean('当前屏幕上方已经存在6个工作区');
      console.log(noPlus, has6Workspaces);

      if (noPlus || has6Workspaces) {
        console.log('检测到6个工作区或无+号，跳出循环');
        break;
      }
      await agent.aiTap("屏幕右上角+号");
      await agent.aiAssert("新增工作区，屏幕上分布着红色的'uos'水印文字，水印与窗口内容相互叠加");
    }

    // 步骤4：切换多任务视图，屏幕水印在顶层显示
    console.log("步骤4：切换多任务视图，屏幕水印在顶层显示");
    for (let i = 2; i < 6; i++) {
      await device.pressKey(`${i}`);
      await agent.aiAssert(`切换到第${i}个工作区，屏幕上分布着红色的"uos"水印文字，水印与窗口内容相互叠加`);
    }
    // 步骤4：退出多任务视图
    console.log("步骤5：退出多任务视图");
    await device.pressKey('s');


  }, { timeout: 1800000, tags: ['1939263', 'level1', 'professional_1060', 'screen_watermark'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：尝试关闭水印
    await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
    // 清理相关进程
    const apps = ['dde-file-manager', 'deepin-terminal'];
    for (const app of apps) {
      await system.exec(`killall -9 ${app} 2>/dev/null || true`);
    }
    await uos.showDesktop();
  });
});
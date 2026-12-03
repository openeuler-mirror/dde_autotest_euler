/**
 * 用例 PMSID: 1798935
 * 用例标题: 查看tar.7z压缩包
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：图片文件 + tar.7z 压缩包
// 注意：应用压缩时默认去掉源文件扩展名，img1.png 的包名为 img1.tar.7z
const IMG_NAME = 'img1.png';
const ARCHIVE_NAME = 'img1.tar.7z';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${IMG_NAME}' '${TEST_HOME}/Desktop/${ARCHIVE_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798935-查看tar.7z压缩包', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造一张图片文件（从系统图标复制一张 png 到桌面）
    await system.exec(`find /usr/share/icons -name '*.png' -size -200k 2>/dev/null | head -1 | xargs -I{} cp '{}' '${TEST_HOME}/Desktop/${IMG_NAME}'`);
    await system.exec('sync');
    const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${IMG_NAME}' && echo ok || echo bad`);
    if (!/ok/.test(String(chk?.stdout || ''))) throw new Error('前置失败：图片文件造数异常');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798935-查看tar.7z压缩包', async ({ device, uos, agent, system }) => {
    // 步骤 1~2: 打开归档管理器，添加一张图片并压缩成 tar.7z 格式
    console.log('===== 步骤 1~2: 添加图片并压缩为 tar.7z =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${IMG_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(IMG_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器窗口显示${IMG_NAME}`);
    await agent.aiTap('下一步');
    await agent.aiTap('zip下拉框');
    await agent.aiTap('tar.7z');
    await agent.aiAssert('格式下拉框显示为tar.7z');
    await agent.aiTap('压缩');

    // 预期 2: 压缩 tar.7z 成功（CLI 轮询回读判据：包生成且内部为一个 tar 条目）
    console.log('===== 步骤 3: CLI 校验 tar.7z 压缩结果 =====');
    let made = false;
    for (let i = 0; i < 20; i++) {
      const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' && echo exists || echo missing`);
      if (/exists/.test(String(chk?.stdout || ''))) { made = true; break; }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!made) throw new Error('断言失败：tar.7z 压缩包未生成');
    let tarOk = false;
    for (let i = 0; i < 5; i++) {
      const lst = await system.exec(`7z l '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' 2>/dev/null | grep -c '\\.tar'`);
      if (/^[1-9]/.test(String(lst?.stdout || '').trim())) { tarOk = true; break; }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!tarOk) throw new Error('断言失败：tar.7z 包内未包含 tar 条目');
    await agent.aiAssert('压缩成功');
    await agent.aiTap('返回');

    // 步骤 3: 使用归档管理器打开上述压缩包
    console.log('===== 步骤 4: 打开 tar.7z 压缩包查看 =====');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ARCHIVE_NAME);
    await agent.aiTap('打开按钮');

    // 预期 1/3: 可以打开压缩包；列表中显示一个 tar 格式的压缩包（不支持显示原始图片文件）
    console.log('===== 步骤 5: 校验包内列表显示 =====');
    await agent.aiAssert('归档管理器打开压缩包成功，列表中显示一个tar格式的压缩包条目，未直接显示原始图片文件');

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798935', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});

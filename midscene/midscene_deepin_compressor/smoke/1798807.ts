/**
 * 用例 PMSID: 1798807
 * 用例标题: 名称与被压缩文件名称一致2
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：路径下有 1.zip 和其他文件 t1.txt
const ZIP_A = '1.zip';
const FILE_B = 't1.txt';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${ZIP_A}' '${TEST_HOME}/Desktop/${FILE_B}' '${TEST_HOME}/Desktop/test.zip'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798807-名称与被压缩文件名称一致2', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面有 1.zip 和 t1.txt
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_A}' '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798807-名称与被压缩文件名称一致2', async ({ device, uos, agent, system }) => {
    // 步骤 2: 选中 1.zip 和 t1.txt，右键压缩
    console.log('===== 步骤 1~2: 多选文件并右键压缩 =====');
    await agent.aiWaitFor(`桌面上显示${ZIP_A}和${FILE_B}的文件图标`);
    await agent.aiTap(ZIP_A);
    // ctrl 多选：xdotool 按住 ctrl，AI 点击第二个文件后释放
    await system.exec('xdotool keydown ctrl');
    try {
      await agent.aiTap(FILE_B);
    } finally {
      await system.exec('xdotool keyup ctrl');
    }
    await agent.aiRightClick(ZIP_A);
    await agent.aiTap('菜单中的压缩');

    // 步骤 3: 设置新压缩包名称为其他文件的名称：test.zip（与被压缩文件不同名，可创建成功）
    console.log('===== 步骤 3: 命名为 test.zip 并压缩 =====');
    await agent.aiTap('压缩对话框中的文件名输入框');
    await device.pressKey('ctrl', 'a');
    await device.pressKey('Delete');
    await device.typeText('test');
    await agent.aiTap('压缩对话框中的压缩按钮');

    // 预期 3: 创建压缩包成功，新压缩包中含有步骤2选中的所有文件
    console.log('===== 步骤 4: CLI 校验压缩结果 =====');
    let made = false;
    for (let i = 0; i < 20; i++) {
      const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/test.zip' && echo exists || echo missing`);
      if (/exists/.test(String(chk?.stdout || ''))) { made = true; break; }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!made) throw new Error('断言失败：test.zip 未生成');
    let bothOk = false;
    for (let i = 0; i < 5; i++) {
      const c1 = await system.exec(`unzip -l '${TEST_HOME}/Desktop/test.zip' | grep -c '${ZIP_A}'`);
      const c2 = await system.exec(`unzip -l '${TEST_HOME}/Desktop/test.zip' | grep -c '${FILE_B}'`);
      if (/^1/.test(String(c1?.stdout || '').trim()) && /^1/.test(String(c2?.stdout || '').trim())) { bothOk = true; break; }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!bothOk) throw new Error('断言失败：新压缩包未包含步骤2选中的所有文件');
  }, { timeout: 600000, tags: ['1798807', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});

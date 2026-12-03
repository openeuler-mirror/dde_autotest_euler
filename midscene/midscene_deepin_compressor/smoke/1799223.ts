/**
 * 用例 PMSID: 1799223
 * 用例标题: 设置压缩类型
 * 生成时间: 2026-11-23 18:12:54
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';
const ZIP_NAME = '新建归档文件.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/新建归档文件'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799223-设置压缩类型', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799223-设置压缩类型', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加多个文件到应用窗口
    console.log('===== 步骤 1: 添加多个文件 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_B);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`压缩列表中显示${FILE_A}和${FILE_B}`);

    // 步骤 2: 选择全部文件，点击下一步
    console.log('===== 步骤 2: 全选并点击下一步 =====');
    await agent.aiTap(FILE_A);
    await device.pressKey('ctrl', 'a');
    await agent.aiTap('下一步');
    // 预期 2（基础项）：压缩前可设置文件名、文件格式、保存路径
    await agent.aiAssert('压缩设置界面显示文件名输入框、文件格式下拉框和保存路径');
    // 分卷压缩/加密选项收在高级选项面板内（默认折叠），先展开再滚动到可视区
    await agent.aiTap('高级选项右侧的按钮');
    await agent.aiScroll('高级选项面板', { direction: 'down', distance: 5 });
    // 预期 2（高级项）：可设置分卷压缩、加密选项
    await agent.aiAssert('高级选项面板中显示分卷压缩和加密文件选项');

    // 步骤 3: 点击返回按钮
    console.log('===== 步骤 3: 点击返回 =====');
    await agent.aiTap('返回');
    // 预期 3: 可以返回到上一级（回到压缩文件列表）
    await agent.aiAssert(`窗口显示压缩文件列表，列表中显示${FILE_A}和${FILE_B}`);

    // 步骤 4: 再进入设置界面，点击压缩按钮
    console.log('===== 步骤 4: 压缩 =====');
    await agent.aiTap('下一步');
    await agent.aiTap('压缩按钮');
    // 预期 4: 可以确认创建压缩文件
    await agent.aiAssert('显示压缩成功界面');
    // CLI 判据：压缩包生成且包含全部文件
    let ok = false;
    for (let i = 0; i < 5; i++) {
      const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${ZIP_NAME}' && echo exists || echo missing`);
      if (/exists/.test(String(chk?.stdout || ''))) { ok = true; break; }
      await system.exec('sleep 2');
    }
    if (!ok) throw new Error('断言失败：压缩包未生成');
    const lst = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    const out = String(lst?.stdout || '');
    if (!new RegExp(FILE_A).test(out) || !new RegExp(FILE_B).test(out)) throw new Error('断言失败：压缩包内文件缺失');
  }, { timeout: 600000, tags: ['1799223', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});

/**
 * 用例 PMSID: 1799015
 * 用例标题: 压缩界面设置项重置情况1
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 *
 * 说明：用例要求同时修改「注释」与「列表加密」，但按支持矩阵
 * 注释仅 zip 支持、列表加密仅 7z/tar.7z 支持，二者无法共存；
 * 本脚本选择 7z 格式（覆盖 格式/文件名/路径/方式/密码/列表加密/分卷 7 项），
 * 注释项跳过并在此备注。
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_NAME = 't1.txt';
const PASSWORD = '123';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_NAME}' '${TEST_HOME}/Desktop/test2.7z'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799015-压缩界面设置项重置情况1', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建测试文件
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799015-压缩界面设置项重置情况1', async ({ device, uos, agent, system }) => {
    // 步骤 1: 进入压缩设置界面
    console.log('===== 步骤 1: 进入压缩设置界面 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${FILE_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器窗口显示${FILE_NAME}`);
    await agent.aiTap('下一步');
    await agent.aiAssert('展示压缩设置界面');
    // 预期 1: 进入压缩设置界面，默认不开启高级选项
    await agent.aiAssert('高级选项开关默认为关闭状态');

    // 步骤 2: 修改压缩格式、文件名、保存路径、压缩方式、密码、开启列表加密、开启分卷压缩
    console.log('===== 步骤 2: 修改各设置项 =====');
    // 开启高级选项
    await agent.aiTap('高级选项右侧的按钮');
    // 修改压缩格式为 7z
    await agent.aiTap('zip下拉框');
    await agent.aiTap('7z');
    await agent.aiAssert('格式下拉框显示为7z');
    // 修改文件名
    await agent.aiTap('文件名输入框');
    await device.pressKey('ctrl', 'a');
    await device.pressKey('Delete');
    await device.typeText('test2');
    await agent.aiAssert('文件名输入框显示test2');
    // 修改保存路径为下载目录
    // 保存到路径为可编辑输入框 + 右侧“...”浏览按钮（点输入框本身不弹对话框）
    await agent.aiTap('保存到路径输入框右侧的三点浏览按钮');
    try {
      await agent.aiWaitFor('显示文件管理器窗口');
    } catch (e) {
      console.warn('路径对话框未打开，重试点击一次');
      await agent.aiTap('保存到路径输入框右侧的三点浏览按钮');
      await agent.aiWaitFor('显示文件管理器窗口');
    }
    await agent.aiTap('窗口左侧边栏的下载选项');
    await agent.aiTap('打开按钮');
    await agent.aiAssert('保存路径显示为下载目录');
    // 修改压缩方式为最好
    await agent.aiTap('压缩方式下拉框');
    await agent.aiTap('最好');
    await agent.aiAssert('压缩方式下拉框显示为最好');
    // 高级选项内：密码、列表加密、分卷压缩
    await agent.aiScroll('高级选项', { direction: 'down', distance: 5 });
    await agent.aiTap('加密文件下方的输入框');
    await device.typeText(PASSWORD);
    await agent.aiAssert(`密码输入框显示${PASSWORD.length}个掩码点`);
    // 加密文件列表为开关（toggle）控件，非复选框
    await agent.aiTap('加密文件列表右侧的开关按钮');
    await agent.aiAssert('加密文件列表开关已处于开启状态');
    await agent.aiTap('分卷压缩前面的复选框');
    await agent.aiAssert('分卷压缩复选框为勾选状态');
    await agent.aiTap('分卷压缩大小输入框');
    await device.typeText('200');
    await agent.aiAssert('分卷压缩大小输入框显示200MB');

    // 步骤 3: 点击界面右上角返回按钮，后点击下一步按钮回到设置界面
    // （返回按钮回到“新建归档文件”向导的文件列表页，用例步骤即：返回后点下一步回到设置界面）
    console.log('===== 步骤 3: 返回后重新进入设置界面 =====');
    await agent.aiTap('界面右上角返回按钮');
    await agent.aiAssert(`界面显示已选文件${FILE_NAME}的列表和下一步按钮`);
    await agent.aiTap('下一步');
    await agent.aiAssert('重新进入压缩设置界面');

    // 预期 3: 除了文件名和路径重置为默认，其他选项应与步骤2保持一致
    console.log('===== 步骤 4: 校验设置项重置情况 =====');
    // 步骤2曾向下滚动查看高级选项，重进设置页后滚动位置保留在下方，先滚回顶部再校验
    try {
      await agent.aiScroll('窗口右侧的设置项列表区域', { direction: 'up', distance: 10 });
    } catch (e) {
      console.warn('滚动设置项列表失败，改为整体界面滚动');
      await agent.aiScroll('压缩设置界面', { direction: 'up', distance: 10 });
    }
    try {
      await agent.aiAssert('文件名输入框已重置为默认名称t1');
    } catch (e) {
      console.warn('文件名输入框仍不可见，再次向上滚动后重试');
      await agent.aiScroll('窗口右侧的设置项列表区域', { direction: 'up', distance: 10 });
      await agent.aiAssert('文件名输入框已重置为默认名称t1');
    }
    await agent.aiAssert('保存路径已重置为默认的桌面路径');
    await agent.aiAssert('格式下拉框仍显示为7z');
    await agent.aiAssert('压缩方式下拉框仍显示为最好');
    await agent.aiAssert('高级选项仍为开启状态');
    await agent.aiScroll('高级选项', { direction: 'down', distance: 5 });
    await agent.aiAssert('密码输入框仍显示3个掩码点');
    await agent.aiAssert('加密文件列表开关仍为开启状态');
    // 大小输入框可能因滚轮经过步进器变为201.0MB，校验其保留数值即可
    await agent.aiAssert('分卷压缩复选框仍为勾选状态，大小输入框显示数值（约200MB）');

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 900000, tags: ['1799015', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});

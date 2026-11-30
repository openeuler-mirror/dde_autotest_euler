/**
 * 用例 PMSID: 1810385
 * 用例标题: 长文件名功能(关闭) - 地址栏和面包屑相关操作
 * 生成时间: 2026-08-28 19:30:00
 * 用例编写人: UT000159（游伟）
 */

describe('1810385-长文件名功能(关闭) - 地址栏和面包屑相关操作', () => {

  const username = process.env.TEST_USERNAME;
  const caseDir = process.env.TESTCASE_DIR;

  const work_dir = `/home/${username}/Documents/`;
  const work_dir_name = "文档";

  // 11 levels deep nested folders
  const nestedFolders = [
    '测试层级一',
    '测试层级二',
    '测试层级三',
    '测试层级四',
    '测试层级五',
    '测试层级六',
    '测试层级七',
    '测试层级八',
    '测试层级九',
    '测试层级十',
    '测试层级十一'
  ];

  const nestedPath = nestedFolders.join('/');

  beforeAll(async ({ device, agent, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();

    // 准备步骤: 清理环境
    console.log('准备步骤：清理环境');
    const { clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await clearEnvironment(system);

    // 准备步骤: 关闭文件管理器
    console.log('准备步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 准备步骤：回到桌面
    console.log('准备步骤：回到桌面');
    await uos.showDesktop();
  });

  beforeEach(async ({ uos, device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');

    // 准备步骤: 清理可能存在的测试文件夹
    console.log('准备步骤：清理可能存在的嵌套测试文件夹');
    await system.exec(`test -d ${work_dir}/${nestedPath} && rm -rf ${work_dir}/${nestedPath} || true`);

    // 准备步骤: 创建11层深的嵌套测试文件夹
    console.log('准备步骤：创建11层深的嵌套测试文件夹');
    await system.exec(`mkdir -p ${work_dir}/${nestedPath}`);

    // 准备步骤: 关闭任务栏合并应用图标
    console.log('准备步骤：关闭任务栏合并应用图标');
    await system.exec('dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.taskmanager -k noTaskGrouping -v true');

    // 准备步骤：打开到最深层嵌套文件夹
    console.log('准备步骤：打开到最深层嵌套文件夹');
    await uos.showDesktop();
    await system.exec(`dde-file-manager ${work_dir}/${nestedPath}`);
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiWaitFor(`文件夹${nestedFolders[nestedFolders.length - 1]}打开成功`);
  });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');

    // 清理步骤: 关闭终端
    console.log('清理步骤：关闭终端');
    await system.exec('killall -15 deepin-terminal');

    // 清理步骤: 关闭所有文件管理器窗口
    console.log('清理步骤：关闭所有文件管理器窗口');
    await system.exec('killall -15 dde-file-manager');

    // 清理步骤: 开启任务栏合并应用图标
    console.log('清理步骤：开启任务栏合并应用图标');
    await system.exec('dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.taskmanager -k noTaskGrouping -v false');

    // 清理步骤: 清理测试文件夹
    console.log('清理步骤：清理嵌套测试文件夹');
    await system.exec(`test -d ${work_dir}/${nestedPath} && rm -rf ${work_dir}/${nestedPath} || true`);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');

    // 清理步骤: 关闭文件管理器
    console.log('清理步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 清理步骤: 最终清理测试文件夹
    console.log('清理步骤：最终清理嵌套测试文件夹');
    await system.exec(`test -d ${work_dir}/${nestedPath} && rm -rf ${work_dir}/${nestedPath} || true`);
  });

  test('1810385-长文件名功能(关闭) - 地址栏和面包屑相关操作_复制地址', async ({ device, agent, uos, system }) => {
    // 步骤 1: 在面包屑上右键
    console.log('步骤 1：在面包屑上右键');
    await agent.aiRightClick(`地址栏面包屑${nestedFolders[nestedFolders.length - 1]}`);

    // 预期 1: 出现右键菜单
    console.log('预期 1：出现右键菜单');
    await agent.aiWaitFor('面包屑右键菜单出现');

    // 步骤 2: 点击复制路径选项
    console.log('步骤 2：点击复制路径选项');
    await agent.aiTap('复制路径');

    // 步骤 3: 打开终端
    console.log('步骤 3：打开终端');
    await system.exec('deepin-terminal');
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiWaitFor('终端打开成功');

    // 步骤 4: 在终端中粘贴路径
    console.log('步骤 4：在终端中粘贴路径');
    await device.pressKey('Ctrl', 'Shift', 'V');

    // 预期 4: 终端显示完整的路径
    console.log('预期 4：终端显示完整的路径');
    await agent.aiAssert(`终端显示完整的路径${work_dir}${nestedPath}, 中间可能换行显示`);
  }, { timeout: 600000, tags: ['1810385', 'level3', 'DITT', 'youwei', 'long filename', 'address bar', 'copy path'] });

  test('1810385-长文件名功能(关闭) - 地址栏和面包屑相关操作_在新窗口中打开', async ({ device, agent, uos, system }) => {
    // 步骤 1: 在面包屑上右键
    console.log('步骤 1：在面包屑上右键');
    await agent.aiRightClick(`地址栏面包屑${nestedFolders[nestedFolders.length - 2]}`);
    await agent.aiWaitFor('面包屑右键菜单出现');

    // 步骤 2: 点击在新窗口中打开选项
    console.log('步骤 2：点击在新窗口中打开选项');
    await agent.aiTap('在新窗口中打开');

    // 预期 2: 在新窗口中打开该路径
    console.log('预期 2：在新窗口中打开该路径');
    await agent.aiWaitFor(`打开文件夹${nestedFolders[nestedFolders.length - 2]}`);
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiAssert(`任务栏上有两个或者两个以上的文件管理器图标`);

  }, { timeout: 600000, tags: ['1810385', 'level3', 'DITT', 'youwei', 'long filename', 'address bar', 'new window'] });

  test('1810385-长文件名功能(关闭) - 地址栏和面包屑相关操作_在新标签中打开', async ({ device, agent, uos, system }) => {
    // 步骤 1: 在面包屑上右键
    console.log('步骤 1：在面包屑上右键');
    await agent.aiRightClick(`地址栏面包屑${nestedFolders[nestedFolders.length - 2]}`);

    // 预期 1: 出现右键菜单
    console.log('预期 1：出现右键菜单');
    await agent.aiWaitFor('面包屑右键菜单出现');

    // 步骤 2: 点击在新标签中打开选项
    console.log('步骤 2：点击在新标签中打开选项');
    await agent.aiTap('在新标签中打开');

    // 预期 2: 在新标签中打开该路径
    console.log('预期 2：在新标签中打开该路径');
    await agent.aiWaitFor(`打开文件夹${nestedFolders[nestedFolders.length - 2]}`);
    await agent.aiAssert(`文件管理器窗口有${nestedFolders[nestedFolders.length - 1]}和${nestedFolders[nestedFolders.length - 2]}两个标签页`);
  }, { timeout: 600000, tags: ['1810385', 'level3', 'DITT', 'youwei', 'long filename', 'address bar', 'new tab'] });

  test('1810385-长文件名功能(关闭) - 地址栏和面包屑相关操作_编辑地址', async ({ device, agent, uos, system }) => {
    // 步骤 1: 在面包屑上右键
    console.log('步骤 1：在面包屑上右键');
    await agent.aiRightClick(`地址栏面包屑${nestedFolders[nestedFolders.length - 1]}`);

    // 预期 1: 出现右键菜单
    console.log('预期 1：出现右键菜单');
    await agent.aiWaitFor('面包屑右键菜单出现');

    // 步骤 2: 点击编辑地址选项
    console.log('步骤 2：点击编辑地址选项');
    await agent.aiTap('编辑地址');

    // 预期 2: 地址栏进入编辑模式
    console.log('预期 2：地址栏进入编辑模式');
    await agent.aiWaitFor('地址栏显示形如/a/b/c的路径, 路径后面可能有|光标闪烁');

    // 步骤 3: 删除并输入新的文件夹路径
    console.log('步骤 3：删除并输入新的文件夹路径');
    await device.pressKey('Ctrl', 'A');
    await device.pressKey('Backspace');
    await device.typeText(`${work_dir}/${nestedFolders.slice(0, nestedFolders.length - 1).join('/')}`, true);

    // 预期 3: 跳转到新的文件夹路径
    console.log('预期 3：跳转到新的文件夹路径');
    await agent.aiWaitFor(`文件夹${nestedFolders[nestedFolders.length - 2]}打开成功`);
  }, { timeout: 600000, tags: ['1810385', 'level3', 'DITT', 'youwei', 'long filename', 'address bar', 'edit address'] });

  test('1810385-长文件名功能(关闭) - 地址栏和面包屑相关操作_切换路径', async ({ device, agent, uos, system }) => {
    // 步骤 1: 点击面包屑第二层级
    console.log('步骤 1：点击面包屑第二层级');
    await agent.aiTap(`地址栏面包屑${nestedFolders[1]}`);

    // 预期 1: 路径切换到第二层级
    console.log('预期 1：路径切换到第二层级');
    await agent.aiWaitFor(`文件夹${nestedFolders[1]}打开成功`);

    // 步骤 2: 点击面包屑第一层级
    console.log('步骤 2：点击面包屑第一层级');
    await agent.aiTap(`地址栏面包屑${nestedFolders[0]}`);

    // 预期 2: 路径切换到第一层级
    console.log('预期 2：路径切换到第一层级');
    await agent.aiWaitFor(`文件夹${nestedFolders[0]}打开成功`);
  }, { timeout: 600000, tags: ['1810385', 'level3', 'DITT', 'youwei', 'long filename', 'address bar', 'breadcrumb', 'click switch path'] });

  test('1810385-长文件名功能(关闭) - 地址栏和面包屑相关操作_后退前进', async ({ device, agent, uos, system }) => {
    // 步骤 1: 点击面包屑切换到第一层级
    console.log('步骤 1：点击面包屑切换到第一层级');
    await agent.aiTap(`地址栏面包屑${nestedFolders[0]}`);
    await agent.aiWaitFor(`文件夹${nestedFolders[0]}打开成功`);

    // 步骤 2: 点击后退按钮
    console.log('步骤 2：点击后退按钮');
    await agent.aiTap('地址栏后退按钮<', { deepThink: true });

    // 预期 2: 后退到${nestedFolders[nestedFolders.length - 1]}
    console.log(`预期 2：后退到${nestedFolders[nestedFolders.length - 1]}`);
    await agent.aiWaitFor(`当前文件夹是${nestedFolders[nestedFolders.length - 1]}`);

    // 步骤 3: 点击前进按钮
    console.log('步骤 3：点击前进按钮');
    await agent.aiTap('地址栏前进按钮>', { deepThink: true });

    // 预期 3: 前进到${nestedFolders[0]}
    console.log(`预期 3：前进到${nestedFolders[0]}`);
    await agent.aiWaitFor(`当前文件夹是${nestedFolders[0]}`);
  }, { timeout: 600000, tags: ['1810385', 'level3', 'DITT', 'youwei', 'long filename', 'address bar', 'forward', 'backward'] });

  test('1810385-长文件名功能(关闭) - 地址栏和面包屑相关操作_回到主目录', async ({ device, agent, uos, system }) => {
    // 步骤 1: 点击地址栏根图标
    console.log('步骤 1：点击地址栏根图标');
    await agent.aiTap('地址栏根图标');

    // 预期 1: 回到主目录
    console.log('预期 1：回到主目录');
    await agent.aiWaitFor('主目录打开成功');

    // 步骤 2: 验证路径
    console.log('步骤 2：验证路径');
    await agent.aiAssert('当前标签是主目录');
  }, { timeout: 600000, tags: ['1810385', 'level3', 'DITT', 'youwei', 'long filename', 'address bar', 'root icon', 'home'] });
});

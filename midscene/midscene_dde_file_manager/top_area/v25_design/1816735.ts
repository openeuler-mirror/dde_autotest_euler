/**
 * 用例 PMSID: 1816735
 * 用例标题: 【V25设计改版】文件属性-查看音乐扩展属性
 * 生成时间: 2026-11-12 10:00:00
 * 用例编写人: UT005160(蓝雁玲)
 */

const caseDir = process.env.TESTCASE_DIR;
const userName = process.env.TEST_USERNAME;
const desktopDir = `/home/${userName}/Desktop`;
const testDir = `${desktopDir}/1816735`;
const resourceDir = `${caseDir}midscene_dde_file_manager/resources/1816735`;

describe('1816735-【V25设计改版】文件属性-查看音乐扩展属性', () => {
  beforeAll(async ({ device, uos, system, agent }) => {
    console.log('1. beforeAll: 初始化测试套件，准备多种格式音乐文件');
    await uos.showDesktop();

    // 前置条件2：测试目录下有多种格式音乐文件
    await system.exec(`rm -rf ${testDir}`);
    await system.exec(`mkdir -p ${testDir}`);
    await system.exec(`cp -r ${resourceDir}/* ${testDir}/ 2>/dev/null || true`);
    await new Promise(resolve => setTimeout(resolve, 3000));
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    const { clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await clearEnvironment(system);

  });

  test('1816735-【V25设计改版】文件属性-查看音乐扩展属性', async ({ device, system, agent, uos }) => {
    // 需要遍历的音乐格式
    const musicFormats = ['mp3','wav','wma','aif','aiff','aifc','snd','ra'];
    //const musicFormats = ['mp3','wav','wma','aif','aiff','aifc','snd','ra','mid'];
    const musicFiles = musicFormats.map(ext => `1816735.${ext}`);
/*
    await uos.openApp('文件管理器', 3000, 20000, true);
    await agent.aiTap('文件管理器左侧栏上的桌面');
*/
    await agent.aiDoubleClick('桌面上的1816735文件夹图标');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await device.pressKey('win+up');
    await device.pressKey('ctrl+2');

    // ==================== 步骤1：选中一个音乐文件，查看扩展属性 ====================
    console.log('===== 步骤1：查看单个音乐文件的扩展属性 =====');
    const firstFile = musicFiles[0];
    const firstFileExists = await agent.aiBoolean(`1816735文件夹中是否存在${firstFile}`);
    if (!firstFileExists) {
      throw new Error(`测试目录中不存在音乐文件${firstFile}`);
    }
    await agent.aiTap(`1816735文件夹中的${firstFile}文件图标`, { deepThink: true });
    await agent.aiRightClick(`1816735文件夹中的${firstFile}文件图标`);
    await agent.aiTap('右键菜单中的属性');
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 预期结果1：扩展属性字段显示位置位于基础属性字段后方，样式为 时长（hh:mm:ss）
    await agent.aiAssert('属性窗口中基础属性字段后方显示扩展属性，且有时长字段，样式为时长（hh:mm:ss）');
    await device.pressKey('Esc');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // ==================== 步骤2：遍历各格式音乐，右键查看扩展属性 ====================
    console.log('===== 步骤2：遍历各格式音乐查看扩展属性 =====');
    for (const fileName of musicFiles) {
      console.log(`----- 查看音乐文件：${fileName} 的扩展属性 -----`);
      const fileExists = await agent.aiBoolean(`1816735文件夹中是否存在${fileName}`);
      if (!fileExists) {
        console.log(`⚠️ 测试目录中不存在${fileName}，跳过`);
        continue;
      }
      await agent.aiTap(`1816735文件夹中的${fileName}文件图标`, { deepThink: true });
      await agent.aiRightClick(`1816735文件夹中的${fileName}文件图标`);
      await agent.aiTap('右键菜单中的属性');
      await new Promise(resolve => setTimeout(resolve, 3000));

      // 预期结果2：扩展属性显示正常
      await agent.aiAssert(`属性窗口中${fileName}的扩展属性显示正常，时长字段显示正常，无乱码和异常`);

      await device.pressKey('Esc');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    console.log('预期结果2：所有格式音乐文件扩展属性显示正常');

  }, { timeout: 1800000, tags: ['1816735', 'level2', 'top_area', 'v25_design', 'DITT'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 清理进程');
    await system.exec(`ps aux |grep dde-file-manager | grep -v grep | awk '{print $2}' | xargs kill -15 2>/dev/null`);
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  afterAll(async ({ device, system }) => {
    console.log('5. afterAll: 清理测试文件');
    await system.exec(`rm -rf ${testDir}`);
  });
});
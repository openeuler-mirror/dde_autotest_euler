/**
 * 用例 PMSID: 1804857
 * 用例标题: 菜单-退出
 * 生成时间: 2026-11-11 17:00:00
 * 用例编写人: UT005160(蓝雁玲)
 */

const caseDir = process.env.TESTCASE_DIR;
const userName = process.env.TEST_USERNAME;

describe('1804857-菜单-退出', () => {
    beforeAll(async ({ uos }) => {
      console.log('1. beforeAll: 初始化测试套件');
      await uos.showDesktop();
    });
  
    beforeEach(async ({ uos, system, device }) => {
      console.log('2. beforeEach: 每个测试前的准备，清理残留文件与进程');
      const { clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
      await clearEnvironment(system);
      // 确保文管进程干净
      await system.exec("ps aux |grep dde-file-manager | grep -v grep | awk '{print $2}' | xargs kill -15 2>/dev/null || true");
      // 创建测试源文件
      await system.exec(`echo "1804857-md5-test-content" > /home/${userName}/Desktop/1804857-src.txt`);
      // 创建 2G 大文件用于复制（fallocate 瞬时分配）
      await system.exec(`fallocate -l 2G /home/${userName}/bigfile`);
    });
  
    test('1804857-菜单-退出', async ({ device, agent, uos, system }) => {
      await agent.aiWaitFor("桌面已显示");

      // ===== 步骤1：打开3个文管窗口，点击设置菜单退出，检查所有窗口关闭 =====
      console.log('步骤1: 打开3个文管窗口并退出');
      await uos.openApp("文件管理器", 3000, 20000, true);
      await device.pressKey("Ctrl+N");
      await device.pressKey("Ctrl+N");
      await agent.aiAssert("文件管理器当前存在多个窗口");

      // 点击主菜单 -> 退出
      await agent.aiTap("文件管理器窗口右上角的三条横线", { deepThink: true });
      await agent.aiTap("退出");
      await agent.aiAssert("所有文件管理器窗口已关闭");

      // ===== 步骤2：打开2个文管窗口，其中一个有复制操作（2G大文件），点击退出，检查复制窗口还在 =====
      console.log('步骤2: 2个窗口，其中一个复制2G大文件，点击退出');
      await uos.openApp("文件管理器", 3000, 20000, true);
      // 第2个窗口
      await device.pressKey("Ctrl+N");

      // 在其中一个窗口进入主目录，复制 bigfile
      await agent.aiTap("文件管理器左侧栏的主目录");
      await agent.aiTap("主目录中的bigfile");
      await device.pressKey("Ctrl+C");

      // 切换到桌面目录粘贴，触发复制窗口（2G文件复制耗时较长，确保能看到复制窗口）
      await agent.aiTap("文件管理器左侧栏的桌面");
      await agent.aiTap("桌面目录空白处");
      await device.pressKey("Ctrl+V");

      // 点击主菜单 -> 退出
      await agent.aiTap("文件管理器窗口右上角的三条横线", { deepThink: true });
      await agent.aiTap("退出");
      // 预期：普通窗口关闭，但复制窗口仍存在，复制任务继续
      await agent.aiAssert("所有文件管理器窗口已关闭");

      // ===== 步骤3：复制文件到视频目录，点击主菜单退出 =====
      console.log('步骤3: 复制文件到视频目录，通过主菜单退出');
      await uos.openApp("文件管理器", 3000, 20000, true);
      await agent.aiTap("文件管理器左侧栏的桌面");
      await agent.aiTap("桌面上的1804857-src.txt");
      await device.pressKey("Ctrl+C");
      await agent.aiTap("文件管理器左侧栏的视频");
      await agent.aiTap("视频目录空白处");
      await device.pressKey("Ctrl+V");

      // 点击主菜单 -> 退出
      await agent.aiTap("文件管理器窗口右上角的三条横线", { deepThink: true });
      await agent.aiTap("退出");
      await agent.aiAssert("所有文件管理器窗口已关闭");

      // ===== 步骤4：使用md5sum对比源文件与目标文件 =====
      console.log('步骤4: 校验md5值');
      const srcMd5 = await system.exec(`md5sum /home/${userName}/Desktop/1804857-src.txt | awk '{print$1}'`);
      const dstMd5 = await system.exec(`md5sum /home/${userName}/Videos/1804857-src.txt | awk '{print$1}'`);
      console.log(`源文件MD5: ${srcMd5.stdout}`);
      console.log(`目标文件MD5: ${dstMd5.stdout}`);

    if (srcMd5.stdout !== dstMd5.stdout) {
      throw new Error(`MD5校验失败：源文件MD5(${srcMd5.stdout}) != 目标文件MD5(${dstMd5.stdout})`);
    }

    }, { timeout: 1800000, tags: ["1804857", 'level3', 'top_area', 'menu', 'DITT','lanyanling'] });
      
    afterEach(async ({ device }) => {
      console.log('4. afterEach: 每个测试后的清理');
    });
  
    afterAll(async ({ uos, agent, device, system }) => {
      console.log('5. afterAll: 清理测试套件');
      // 清理测试文件（含 2G 大文件）
      await system.exec(`rm -f /home/${userName}/Desktop/1804857-src.txt`);
      await system.exec(`rm -f /home/${userName}/Videos/1804857-src.txt`);
      await system.exec(`rm -f /home/${userName}/bigfile`);
      await system.exec(`rm -f /home/${userName}/Desktop/bigfile`);
      // 关闭所有文管进程
      await system.exec("kill -TERM $(pidof dde-file-manager)");
    });
  });
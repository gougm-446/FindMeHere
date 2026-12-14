# FindMeHere

微信小程序 · 记录、分享、相聚

当前为重启前的 Taro 恢复源码与开发准备基线。2.2 是待实施的产品设计，当前应用尚未具备新版功能。

- [产品范围](docs/restart/PRD-v2.2.md) · [高保真画板说明](docs/restart/design-v2.2/README.md)
- [技术方案 v1.0](docs/restart/tech-v1.0/README.md) · [批准记录](docs/restart/tech-v1.0/REVIEW-STATUS.md)
- [开发任务台账](docs/restart/tech-v1.0/tasks/TASK-STATUS.md) · [编码前检查](docs/restart/tech-v1.0/verification/gate-a-design-check.md)

## 本地构建

使用 Node 20，在仓库根目录执行以下命令。

```sh
npm ci --registry=https://registry.npmjs.org
npm run build:weapp
./node_modules/.bin/tsc --noEmit --skipLibCheck
```

微信开发者工具导入根目录，输出目录为 dist。公开版本使用 touristappid 占位。构建时从 FMH_CLOUD_ENV_ID 读取开发环境标识，未配置时跳过云初始化。真实联调须先核实独立开发环境与对应 AppID，不要在公开提交中包含真实配置。旧实现仍有客户端直连和本地缓存路径，严禁直接作为生产发布版本。五项既有类型错误和验证范围见 [基线](docs/restart/tech-v1.0/verification/baseline.md)。

新版本从空环境开始，禁止将旧测试数据或示例文件直接灌入正式环境。没有部署脚本自动创建资源。

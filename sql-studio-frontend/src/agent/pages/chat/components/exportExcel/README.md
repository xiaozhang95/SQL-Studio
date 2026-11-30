# ExportExcel

界面固定文案通过共享 useTranslation 跟随已保存语言切换；SQL、用户输入和数据库返回内容按原文展示。

导出错误使用共享 ErrorNotice，在导出操作所属区域展示。

value/title受控，导出当前已获取表格及目录数据为xlsx。懒加载exceljs，无额外SQL或模型请求；原字符串保持字符串，公式样式文本不转换为公式，重复列名保持位置，NULL为空单元格。截断结果明确标记；busy防重复点击，错误局部展示。

QueryResult 为工具结果及助手回答中的每张表提供导出，范围为该表已经返回的全部行。截断说明包含在按钮的可访问名称中。

导出的位置与间距由 QueryResult 或 RoundFooter 决定。两处共用与「运行」同尺寸的蓝色主按钮，显示下载图标和「导出 Excel」。

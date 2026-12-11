import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { unlinkSync } from "node:fs";
import path from "node:path";
const database=new DatabaseSync(fileURLToPath(new URL("../.taskrypt-data/workspace.sqlite",import.meta.url)));
const target=process.argv[2];
if(!target||!/^[0-9a-f-]{36}$/.test(target))throw new Error("An exact generated test task or attachment ID is required.");
const attachment=database.prepare("SELECT data FROM records WHERE bucket='files' AND id=?").get(target);
const taskId=attachment?JSON.parse(attachment.data).taskId:target;
const row=database.prepare("SELECT data FROM records WHERE bucket='tasks' AND id=?").get(taskId);
if(!row)throw new Error("Test task not found.");
const task=JSON.parse(row.data);
if(task.title!=="QA lifecycle verification"||task.description!=="Automated local test. No real funds."||!task.preview)throw new Error("Refusing to remove a non-test task.");
const directory=fileURLToPath(new URL("../.taskrypt-data/attachments/",import.meta.url));
for(const row of database.prepare("SELECT id FROM records WHERE bucket='files' AND json_extract(data,'$.taskId')=?").all(taskId)){
  if(!/^[0-9a-f-]{36}$/.test(row.id))throw new Error("Invalid attachment ID.");
  const file=path.resolve(directory,row.id);
  if(path.dirname(file)!==path.resolve(directory))throw new Error("Attachment is outside the test directory.");
  unlinkSync(file);
}
database.prepare("DELETE FROM records WHERE (bucket='tasks' AND id=?) OR (bucket IN ('entries','milestones','reviews','notifications','saved','files') AND json_extract(data,'$.taskId')=?)").run(taskId,taskId);
database.close();
console.log("Removed only the identified QA task and its generated collaboration data.");

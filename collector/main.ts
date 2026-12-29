import { collect } from "./collect.ts";
import { describeError } from "./errors.ts";
import * as sogang from "./schools/sogang.ts";

try {
  await collect({ school: sogang, schoolId: "sogang", dataDir: "data" });
} catch (error) {
  console.error(describeError(error));
  process.exitCode = 1;
}

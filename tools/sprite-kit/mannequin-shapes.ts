import { readFileSync } from 'node:fs'
import { mannequinShapes, type RigPose } from '../../src/omake-mannequin.ts'

const poses: RigPose[] = JSON.parse(readFileSync(0, 'utf8'))
process.stdout.write(JSON.stringify(poses.map(mannequinShapes)))

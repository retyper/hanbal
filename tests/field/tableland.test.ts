import { drawEarthenBank } from '../../src/field/viewRampartSoil.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mvpHighMap, mapFor } from '../../src/field/map.ts'
import { elevationAt, bowDistance } from '../../src/field/bowRange.ts'
import { P } from '../../src/tune/params.ts'
import { G_HIGH } from '../../src/field/types.ts'

test('the high battlefield has a broad upper shelf and intermediate traversable benches, mirrored in campaign', () => {
  const map = mvpHighMap()
  const opposite = mapFor({ edgeKind:'field', nodeKind:'field', tags:{highland:true}, approach:'march', ambush:'none', water:false, field:true }, 0)!
  assert.equal(map.tableland, 1)
  assert.equal(opposite.tableland, 0)
  const zones = [0, 0, 0], unit = P.field.unit
  for (let x = 0; x < map.u; x++) for (let y = 0; y < map.w; y++) {
    const sample = (x + .5) * unit, row = (y + .5) * unit
    const z = elevationAt(map.cells, map.w, sample, row, map.tableland)
    const mirrored = elevationAt(opposite.cells, opposite.w, map.u * unit - 1 - sample, row, opposite.tableland)
    assert.equal(z, mirrored)
    if (z > 150 && z < 480) zones[0]!++
    if (z > 480 && z < 750) zones[1]!++
    if (z >= 750) { zones[2]!++; assert.equal(map.cells[x * map.w + y], G_HIGH) }
  }
  assert.ok(zones[0]! > map.cells.length * .055)
  assert.ok(zones[1]! > map.cells.length * .055)
  assert.ok(zones[2]! > map.cells.length * .20)
  assert.ok(bowDistance(800,250,true,false,false) > bowDistance(250,800,true,false,false))
})


test('repeated earthen bank tiles never sample the transparent terminals in the artwork', t => {
  const width = 8, height = 896, image = { naturalWidth:width, naturalHeight:height } as HTMLImageElement
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  const previous = Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true, value:{ createElement:() => ({
    getContext:() => ({drawImage(){}, getImageData:() => ({data}), putImageData(){}}),
  }) }})
  t.after(() => {
    if (previous) Object.defineProperty(globalThis,'document',previous)
    else Reflect.deleteProperty(globalThis,'document')
  })
  let painted = 0
  const ctx = {globalAlpha:1, save(){}, restore(){}, translate(){}, scale(){},
    drawImage(_im:unknown, _x:number, sy:number, _sw:number, sh:number, _dx:number, _dy:number, _dw:number, dh:number) {
      assert.ok(sy >= 45 && sy + sh <= height - 45, 'the painted source must stay in the opaque strip')
      painted += dh
    },
  } as unknown as CanvasRenderingContext2D
  drawEarthenBank(ctx,image,null,0,48,-8,74,24)
  assert.ok(Math.abs(painted - 82*24) < .001, 'both forward and reverse cycles cover the entire run')
})

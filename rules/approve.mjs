import { resolve } from 'node:path'
import { askOwner } from './owner.mjs'
import { findBase } from './project.mjs'

const root = resolve(import.meta.dirname, '..')
await askOwner(root, findBase(root))

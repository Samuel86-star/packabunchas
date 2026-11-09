// Same ownership and stale-completion contract as the production image loader.
import {createResources as createImageResources} from '../image-resources.js';
export function createResources(options){return createImageResources(options);}

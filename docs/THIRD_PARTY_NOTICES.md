# Third-party notices

| Dependency or asset | Provenance |
| --- | --- |
| Bricolage Grotesque | Local font with its [SIL Open Font License 1.1 notice](../frontend/public/fonts/bricolagegrotesque-OFL.txt). |
| DM Sans | Local font with its [SIL Open Font License 1.1 notice](../frontend/public/fonts/dmsans-OFL.txt). |
| MiniLM ONNX | [Xenova export](https://huggingface.co/Xenova/all-MiniLM-L6-v2), based on [Sentence Transformers all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2), whose model card records Apache-2.0. |
| DINOv2 ONNX | [Xenova export](https://huggingface.co/Xenova/dinov2-small), based on [Meta DINOv2 Small](https://huggingface.co/facebook/dinov2-small). The upstream model card and [repository](https://github.com/facebookresearch/dinov2) identify Apache-2.0. The export page does not display a separate license badge. We do not commit its weights. |
| Demo photo fixtures | scikit-image sample-data provenance records CC0 for Rachel Michetti's coffee photo, public domain for Stefan van der Walt's clock and no known restrictions for the Brooklyn Museum coin image. [Sample data provenance](https://github.com/scikit-image/scikit-image/blob/v0.24.0/skimage/data/_fetchers.py) |

Original CampusMart source uses the [MIT License](../LICENSE). Bundled fonts remain under OFL 1.1 with their accompanying license files. The unused `frontend/public/vite.svg` is a Vite starter asset distributed under the [upstream MIT license](https://github.com/vitejs/vite/blob/main/LICENSE), copyright 2019–present VoidZero Inc. and Vite contributors. The MIT permission and warranty terms in the root license also accompany that asset.

## Release artwork

Both replacements were generated on 12 December 2026 IST using built-in OpenAI ImageGen and text prompts only. CampusMart permits redistribution of these outputs under the [MIT terms](../LICENSE) to the extent it holds applicable rights. See [OpenAI's output terms](https://openai.com/policies/row-terms-of-use/).

| Release file | Generation and processing |
| --- | --- |
| [Homepage collage](../frontend/public/campus-hero.webp) | Prompted for a fictional adult South Asian student with headphones, backpack and cream sweatshirt beside a fictional concrete university library, in a wide editorial cutout with a white edge and transparent background. No reference images, real subjects, brands or lettering were supplied. Encoded as a 1350 × 450 WebP with transparency. |
| [Foldable study table](assets/demo/foldable-study-table.webp) | Prompted for a light maple folding lap desk with a blank notebook and pencil in a student room, without people, logos or screens. Encoded as an 800 × 600 WebP and installed in the isolated demo's existing table listing. |

The homepage, Discovery and Shopping Assistant captures were regenerated with the replacement images. All nine portfolio screenshots use synthetic demo accounts. The coffee and clock photographs retain the provenance listed above. The Brooklyn Museum coin image was used as a local evaluation distractor.

The supplied design reference PNGs remain private and are excluded from the proposed release files. Demo uploads and model assets remain outside Git. Npm and Python lockfiles or pins specify runtime dependencies, which retain their own licenses.

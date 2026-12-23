"""Draws every picture of the ride as an SVG into ../svg/ and lists them in ../svg/kit.json. Needs nothing but Python 3."""
import sys
from pen import write_kit
import nature
nature.all_nature()
try:
    import houses, train
    houses.all_houses(); train.all_train()
except ImportError as e:
    print(e)
write_kit()

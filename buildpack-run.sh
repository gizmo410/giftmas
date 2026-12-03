#!/bin/sh
# Runs after the Meteor Heroku buildpack. The built app is already in
# .meteor/heroku_build, so the checkout can be removed from the slug.
set -eu

export GIFTMAS_SLUG_CLEANUP=1
sh scripts/clean-pipeline.sh

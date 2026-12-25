#!/bin/sh
# Host tests of the AIS decoder. Needs only a C++ compiler.
set -e
here=$(cd "$(dirname "$0")" && pwd)
out=${TMPDIR:-/tmp}/sx1276-ais-host-test
c++ -std=c++17 -Wall -Wextra -O1 -fsanitize=address,undefined -fno-sanitize-recover=all -o "$out" "$here/host_test.cpp"
"$out"

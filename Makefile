PYTHON ?= python3
CXX ?= c++
CXXFLAGS ?= -O2 -Wall -Wextra -Wpedantic

.PHONY: all test web-test python-test native-test portable
all: build/cueloom-peaks portable

build/cueloom-peaks: native/peaks.cpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) -std=c++17 $< -o $@

portable:
	$(PYTHON) scripts/portable.py

test: python-test web-test native-test

python-test:
	$(PYTHON) -m unittest discover -s tests -p 'test_python*.py'

web-test:
	node --test tests/*.test.cjs

native-test: build/cueloom-peaks
	$(PYTHON) -m unittest discover -s tests -p 'test_native.py'

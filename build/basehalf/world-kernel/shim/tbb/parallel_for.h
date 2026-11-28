/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// A stand-in on one thread for the calls the kernel makes into TBB, so that the
// kernel builds without TBB. The engine's module has one thread: the body of a
// loop runs in order, and an arena runs what it is given at once.

#pragma once

namespace tbb {

template <typename Index, typename Body>
void parallel_for(Index first, Index last, const Body& body)
{
	for (Index i = first; i < last; ++i)
	{
		body(i);
	}
}

class task_arena
{
public:
	template <typename F>
	auto execute(F&& f) -> decltype(f())
	{
		return f();
	}
};

}

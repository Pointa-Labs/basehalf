/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The allocator of C in place of TBB's own. See parallel_for.h.

#pragma once

#include <stdlib.h>

inline void* scalable_malloc(size_t size)
{
	return malloc(size);
}

inline void* scalable_calloc(size_t count, size_t size)
{
	return calloc(count, size);
}

inline void* scalable_realloc(void* ptr, size_t size)
{
	return realloc(ptr, size);
}

inline void scalable_free(void* ptr)
{
	free(ptr);
}
